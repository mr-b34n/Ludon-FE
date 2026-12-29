export * from "./client";
export * from "./types";
export * from "./extractors";

export * from "./endpoints/auth.api";
export * from "./endpoints/community.api";
export * from "./endpoints/post.api";
export * from "./endpoints/game.api";
export * from "./endpoints/social.api";
export * from "./endpoints/platform.api";
export * from "./endpoints/credibility.api";

export {
    uploadImageToR2,
    requestPresignedUrl,
    uploadToR2Bucket,
    confirmUploadWithBackend,
    getStoredToken,
    type UploadOptions,
    type UploadImageResult,
    type PresignedUrlPayload,
    type PresignedUrlResponse,
} from "../services/upload-service";
export { processImagePipeline, type UploadType, type ProcessedImageResult, MAX_IMAGE_SIZES, ALLOWED_IMAGE_MIMES, validateImageFile } from "../utils/image-processor";
