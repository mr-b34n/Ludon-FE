import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EmailManagementCard } from "./EmailManagementCard";
import { PasswordManagementCard } from "./PasswordManagementCard";

describe("Account settings security forms autofill prevention", () => {
    it("prevents browser login autofill on EmailManagementCard", () => {
        const html = renderToStaticMarkup(
            <EmailManagementCard
                isEmailVerified={true}
                emailPendingVerify={false}
                verifyCooldownSeconds={0}
                isSendingVerifyEmail={false}
                isCheckingVerify={false}
                displayEmail="gamer@ludon.com"
                authLoading={false}
                emailSuccessMsg={null}
                emailErrorMsg={null}
                isChangingEmail={false}
                isCancellingEmailChange={false}
                newEmail=""
                emailPasswordConfirm=""
                onNewEmailChange={vi.fn()}
                onEmailPasswordConfirmChange={vi.fn()}
                onConfirmVerification={vi.fn()}
                onSendVerificationEmail={vi.fn()}
                onChangeEmailSubmit={vi.fn()}
            />
        );

        const lowerHtml = html.toLowerCase();
        expect(lowerHtml).toContain('<form autocomplete="off"');
        expect(lowerHtml).not.toContain('autocomplete="email"');
        expect(lowerHtml).not.toContain('autocomplete="current-password"');
        expect(lowerHtml).toContain('name="new-email-address"');
        expect(lowerHtml).toContain('name="email-change-confirm-password"');
        expect(lowerHtml).toContain('autocomplete="new-password"');
    });

    it("prevents browser current-password autofill on PasswordManagementCard", () => {
        const html = renderToStaticMarkup(
            <PasswordManagementCard
                isEmailVerified={true}
                changePwdState={{ currentPassword: "", newPassword: "", confirmPassword: "" }}
                changePwdLoading={false}
                changePwdError={null}
                changePwdSuccess={null}
                onChangePwdStateChange={vi.fn()}
                onChangePasswordSubmit={vi.fn()}
            />
        );

        const lowerHtml = html.toLowerCase();
        expect(lowerHtml).toContain('<form autocomplete="off"');
        expect(lowerHtml).not.toContain('autocomplete="current-password"');
        expect(lowerHtml).toContain('name="current-password-verify"');
        expect(lowerHtml).toContain('name="new-password"');
        expect(lowerHtml).toContain('name="confirm-new-password"');
    });
});
