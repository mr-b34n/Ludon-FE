import { Laptop, DeviceMobile as Smartphone, DeviceTablet as Tablet, Globe } from "@phosphor-icons/react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    AppleBrandIcon as faApple,
    WindowsBrandIcon as faWindows,
    LinuxBrandIcon as faLinux,
    AndroidBrandIcon as faAndroid,
} from "@/shared/components/ui/BrandIcons";

interface SessionDeviceIconProps {
    os?: string;
    device?: string;
    deviceType?: string;
    isMobile?: boolean;
    className?: string;
}

export function SessionDeviceIcon({ os, device, deviceType, isMobile, className }: SessionDeviceIconProps) {
    const osLower = (os || "").toLowerCase();
    const devLower = (device || deviceType || "").toLowerCase();

    if (osLower.includes("android") || devLower.includes("android")) {
        return <FontAwesomeIcon icon={faAndroid} className={className} />;
    }

    if (
        osLower.includes("iphone") ||
        devLower.includes("iphone") ||
        osLower === "ios" ||
        osLower.includes("ipad") ||
        devLower.includes("ipad")
    ) {
        return <FontAwesomeIcon icon={faApple} className={className} />;
    }

    if (osLower.includes("mac") || osLower.includes("darwin") || devLower.includes("mac") || osLower.includes("apple")) {
        return <FontAwesomeIcon icon={faApple} className={className} />;
    }

    if (osLower.includes("windows") || osLower.includes("win") || devLower.includes("windows")) {
        return <FontAwesomeIcon icon={faWindows} className={className} />;
    }

    if (
        osLower.includes("linux") ||
        osLower.includes("ubuntu") ||
        osLower.includes("debian") ||
        osLower.includes("fedora") ||
        osLower.includes("arch") ||
        osLower.includes("manjaro") ||
        osLower.includes("mint") ||
        osLower.includes("steamos") ||
        devLower.includes("linux")
    ) {
        return <FontAwesomeIcon icon={faLinux} className={className} />;
    }

    if (devLower === "tablet" || devLower.includes("tablet") || osLower.includes("tablet")) {
        return <Tablet className={className} />;
    }

    if (devLower === "mobile" || devLower.includes("mobile") || isMobile) {
        return <Smartphone className={className} />;
    }

    if (devLower === "browser") {
        return <Globe className={className} />;
    }

    return <Laptop className={className} />;
}
