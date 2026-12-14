import { processImagePipeline, type UploadType, type ProcessedImageResult } from '../utils/image-processor';
import { getApiBaseUrl, apiRequest, isApiEnabled } from '../api/client';
import { translate } from '@/shared/hooks/useTranslate';

export interface UploadOptions {
    file: File;
    type: UploadType;
    token?: string;      // JWT Token của user (tự động lấy từ localStorage nếu không truyền)
    postId?: string;    // Bắt buộc nếu type === 'post'
}

export interface UploadImageResult {
    fileKey: string;
    avatarUrl?: string;
    coverUrl?: string;
    imageUrl?: string;
    url?: string;
    width?: number;
    height?: number;
    [key: string]: unknown;
}

export interface PresignedUrlPayload {
    type: UploadType;
    originalSize: number;
    originalMimeType: string;
    postId?: string;
}

export interface PresignedUrlResponse {
    presignedUrl: string;
    fileKey: string;
    raw?: unknown;
}

/**
 * Lấy token lưu trữ trong trình duyệt nếu không truyền token trực tiếp
 */
export function getStoredToken(): string | null {
    if (typeof window === 'undefined') return null;
    return (
        localStorage.getItem('ludon_access_token') ||
        localStorage.getItem('indieg_access_token') ||
        localStorage.getItem('access_token')
    );
}

/**
 * BƯỚC 1: Xin Presigned URL từ NestJS Backend (POST /storage/presigned-url)
 */
interface PresignedUrlBackendResponse {
    presignedUrl?: string;
    url?: string;
    uploadUrl?: string;
    fileKey?: string;
    key?: string;
    data?: {
        presignedUrl?: string;
        url?: string;
        fileKey?: string;
        key?: string;
    };
    [key: string]: unknown;
}

export async function requestPresignedUrl(
    payload: PresignedUrlPayload,
    token?: string | null
): Promise<PresignedUrlResponse> {
    const activeToken = token || getStoredToken();

    const requestBody: Record<string, unknown> = {
        type: payload.type,
        originalSize: payload.originalSize,
        originalMimeType: payload.originalMimeType,
    };
    if (payload.postId) {
        requestBody.postId = payload.postId;
    }

    let presignedData: PresignedUrlBackendResponse;
    try {
        presignedData = await apiRequest<PresignedUrlBackendResponse>('/storage/presigned-url', {
            method: 'POST',
            token: activeToken || undefined,
            body: requestBody,
        });
    } catch (fetchError: unknown) {
        console.error('[Storage Pipeline] ❌ Lỗi kết nối tới /storage/presigned-url:', fetchError);
        const errDetails = fetchError instanceof Error ? fetchError.message : String(fetchError);
        throw new Error(
            translate('upload.errPresignedConnection', { details: errDetails }),
            { cause: fetchError }
        );
    }

    const presignedUrl =
        presignedData.presignedUrl ||
        presignedData.url ||
        presignedData.uploadUrl ||
        presignedData.data?.presignedUrl ||
        presignedData.data?.url;

    const fileKey =
        presignedData.fileKey ||
        presignedData.key ||
        presignedData.data?.fileKey ||
        presignedData.data?.key;

    if (!presignedUrl || !fileKey) {
        console.error('[Storage Pipeline] ❌ Dữ liệu trả về thiếu presignedUrl hoặc fileKey:', presignedData);
        throw new Error(translate('upload.errInvalidPresignedResponse'));
    }

    return { presignedUrl, fileKey, raw: presignedData };
}

/**
 * BƯỚC 3: Tải trực tiếp Blob WebP lên Cloudflare R2 bằng PUT request
 */
export async function uploadToR2Bucket(presignedUrl: string, blob: Blob): Promise<void> {
    if (!isApiEnabled()) {
        return;
    }

    let uploadR2Res: Response;
    try {
        uploadR2Res = await fetch(presignedUrl, {
            method: 'PUT',
            headers: {
                'Content-Type': 'image/webp',
            },
            body: blob,
        });
    } catch (r2Error: unknown) {
        console.error('[Storage Pipeline] ❌ Lỗi mạng khi upload lên Cloudflare R2:', r2Error);
        throw new Error(
            translate('upload.errR2Network', {
                details: r2Error instanceof Error ? r2Error.message : String(r2Error),
            }),
            { cause: r2Error }
        );
    }

    if (!uploadR2Res.ok) {
        console.error('[Storage Pipeline] ❌ Cloudflare R2 trả về mã lỗi:', uploadR2Res.status, uploadR2Res.statusText);
        throw new Error(
            translate('upload.errR2Status', {
                status: uploadR2Res.status,
                statusText: uploadR2Res.statusText,
            })
        );
    }
}

/**
 * Lấy Base URL của Cloudflare R2 / S3 Public CDN từ biến môi trường hoặc localStorage
 */
export function getStoragePublicBaseUrl(): string {
    const envUrl =
        (import.meta.env.VITE_R2_PUBLIC_URL as string | undefined) ||
        (import.meta.env.VITE_STORAGE_PUBLIC_URL as string | undefined) ||
        (import.meta.env.VITE_CDN_BASE_URL as string | undefined) ||
        (typeof window !== 'undefined' ? localStorage.getItem('ludon_r2_public_url') || localStorage.getItem('indieg_r2_public_url') || localStorage.getItem('r2_public_url') : null);

    if (envUrl && envUrl.trim()) {
        return envUrl.trim().replace(/\/+$/, '');
    }
    return '';
}

/**
 * Tạo Public URL hoàn chỉnh trên Client trước khi gửi lên Backend.
 * Đảm bảo luôn trả về định dạng HTTP/HTTPS URL hợp lệ cho @IsUrl() validator trên NestJS.
 */
export function getPublicStorageUrl(fileKeyOrUrl: string, presignedUrl?: string): string {
    if (!fileKeyOrUrl) return '';

    // Nếu đã là một URL đầy đủ hợp lệ
    if (/^https?:\/\//i.test(fileKeyOrUrl)) {
        return fileKeyOrUrl;
    }

    const cleanKey = fileKeyOrUrl.replace(/^\/+/, '');
    const publicBase = getStoragePublicBaseUrl();

    // 1. Nếu người dùng cấu hình VITE_R2_PUBLIC_URL trong .env hoặc localStorage
    if (publicBase) {
        return `${publicBase}/${cleanKey}`;
    }

    // 2. Nếu có presignedUrl, thử trích xuất origin/path sạch (bỏ query parameters)
    if (presignedUrl && /^https?:\/\//i.test(presignedUrl)) {
        try {
            const urlObj = new URL(presignedUrl);
            return `${urlObj.origin}${urlObj.pathname}`;
        } catch {
            // bỏ qua nếu parse URL thất bại
        }
    }

    // 3. Fallback an toàn (trả về URL hợp lệ để vượt qua kiểm tra @IsUrl() của Backend)
    const apiBase = getApiBaseUrl();
    if (/^https?:\/\//i.test(apiBase)) {
        return `${apiBase.replace(/\/+$/, '')}/storage/${cleanKey}`;
    }

    return `https://storage.ludon.com/${cleanKey}`;
}

/**
 * BƯỚC 4: Xác nhận và cập nhật Database trên Backend (PATCH /profiles/me cho avatar/cover, POST /posts/:id/images cho post)
 */
export async function confirmUploadWithBackend(
    type: UploadType,
    fileKeyOrUrl: string,
    _postId?: string,
    token?: string | null,
    presignedUrl?: string
): Promise<UploadImageResult> {
    if (!isApiEnabled()) {
        return {
            fileKey: fileKeyOrUrl,
            avatarUrl: type === 'avatar' ? fileKeyOrUrl : undefined,
            coverUrl: type === 'cover' ? fileKeyOrUrl : undefined,
            imageUrl: type === 'post' ? fileKeyOrUrl : undefined,
            url: fileKeyOrUrl,
        };
    }

    const activeToken = token || getStoredToken();

    // Đảm bảo public URL hợp lệ chuẩn bị gửi lên Backend (cho các endpoint yêu cầu @IsUrl)
    const publicUrl = getPublicStorageUrl(fileKeyOrUrl, presignedUrl);

    let confirmPath: string;
    let method: "PATCH" | "POST";
    let bodyData: Record<string, unknown>;

    if (type === 'avatar') {
        const cacheBustedUrl = publicUrl.includes('?') ? publicUrl : `${publicUrl}?v=${Date.now()}`;
        confirmPath = '/profiles/me';
        method = 'PATCH';
        bodyData = { avatarUrl: cacheBustedUrl };
    } else if (type === 'cover') {
        const cacheBustedUrl = publicUrl.includes('?') ? publicUrl : `${publicUrl}?v=${Date.now()}`;
        confirmPath = '/profiles/me';
        method = 'PATCH';
        bodyData = { coverUrl: cacheBustedUrl };
    } else {
        // For post, comment, community-logo, and community-cover uploads, return the public URL
        // directly so the caller attaches it to create/update mutations without overwriting arrays.
        return {
            fileKey: fileKeyOrUrl,
            imageUrl: publicUrl,
            url: publicUrl,
        };
    }

    try {
        const confirmData = await apiRequest<Record<string, unknown>>(confirmPath, {
            method,
            token: activeToken || undefined,
            body: bodyData,
        });
        return { fileKey: fileKeyOrUrl, ...confirmData };
    } catch (confError: unknown) {
        console.error('[Storage Pipeline] ❌ Lỗi xác nhận cập nhật với Backend:', confError);
        const errDetails = confError instanceof Error ? confError.message : String(confError);
        throw new Error(
            translate('upload.errConfirmUpload', { details: errDetails }),
            { cause: confError }
        );
    }
}

/**
 * Luồng Upload ảnh 3 bước tiêu chuẩn:
 * 1. Xin Presigned URL từ Backend (POST /storage/presigned-url)
 * 2. Xử lý & nén ảnh trên Browser (Resize, Crop, WebP Blob)
 * 3. Upload trực tiếp từ Browser lên Cloudflare R2 (PUT Presigned URL)
 * 4. Xác nhận và cập nhật dữ liệu với Backend qua PATCH /profiles/me
 */
export async function uploadImageToR2({
    file,
    type,
    token: customToken,
    postId,
}: UploadOptions): Promise<UploadImageResult> {
    const token = customToken || getStoredToken();
    if (!token) {
        console.warn('[Storage Pipeline] ⚠️ Không tìm thấy JWT token trong localStorage (ludon_access_token / access_token)');
    }

    // BƯỚC 1: Xin Presigned URL từ NestJS Backend
    const presigned = await requestPresignedUrl(
        {
            type,
            originalSize: file.size,
            originalMimeType: file.type || 'image/jpeg',
            postId,
        },
        token
    );

    // BƯỚC 2: Xử lý nén ảnh trên Client (Resize / Crop / Convert to WebP)
    const processed: ProcessedImageResult = await processImagePipeline(file, type);

    // BƯỚC 3: Upload TRỰC TIẾP từ Browser -> Cloudflare R2 Bucket qua Presigned URL
    await uploadToR2Bucket(presigned.presignedUrl, processed.blob);

    // BƯỚC 4: Xác minh và cập nhật Database trên Backend qua PATCH /profiles/me
    const rawData = presigned.raw as Record<string, unknown> | undefined;
    const rawUrlCandidate =
        rawData?.avatarUrl ||
        rawData?.coverUrl ||
        rawData?.imageUrl ||
        rawData?.url ||
        rawData?.publicUrl ||
        (rawData?.data as Record<string, unknown> | undefined)?.avatarUrl ||
        (rawData?.data as Record<string, unknown> | undefined)?.coverUrl ||
        (rawData?.data as Record<string, unknown> | undefined)?.url ||
        (rawData?.data as Record<string, unknown> | undefined)?.publicUrl ||
        presigned.fileKey;

    const publicUrl = getPublicStorageUrl(String(rawUrlCandidate), presigned.presignedUrl);

    const confirmData = await confirmUploadWithBackend(
        type,
        publicUrl,
        postId,
        token,
        presigned.presignedUrl
    );

    const finalAvatarUrl = (confirmData.avatarUrl as string) || (type === 'avatar' ? publicUrl : undefined);
    const finalCoverUrl = (confirmData.coverUrl as string) || (type === 'cover' ? publicUrl : undefined);
    const resolvedPublicUrl = type === 'avatar' ? (finalAvatarUrl || publicUrl) : type === 'cover' ? (finalCoverUrl || publicUrl) : publicUrl;

    return {
        ...confirmData,
        avatarUrl: type === 'avatar' ? resolvedPublicUrl : (confirmData.avatarUrl as string),
        coverUrl: type === 'cover' ? resolvedPublicUrl : (confirmData.coverUrl as string),
        imageUrl: (type === 'post' || type === 'comment' || type === 'community-logo' || type === 'community-cover') ? publicUrl : (confirmData.imageUrl as string),
        url: resolvedPublicUrl,
        fileKey: presigned.fileKey,
        width: processed.width,
        height: processed.height,
    };
}
