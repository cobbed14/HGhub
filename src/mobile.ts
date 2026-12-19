/**
 * Android 宿主桥接（见 src-tauri/gen/android/app/src/main/java/com/hghub/huangguo/MainActivity.kt）。
 * 浏览器、桌面端和 iOS 上不存在该对象，所有调用都安全降级。
 */
type AndroidBridge = {
  copyText: (text: string) => boolean;
  setOrientation: (landscape: boolean) => void;
  setImmersive: (enabled: boolean) => void;
  setSystemBarsLight: (light: boolean) => void;
  setKeepScreenOn: (enabled: boolean) => void;
};

function bridge(): AndroidBridge | undefined {
  return (window as unknown as { HGhubAndroid?: AndroidBridge }).HGhubAndroid;
}

function call(method: keyof Omit<AndroidBridge, "copyText">, value: boolean) {
  try {
    bridge()?.[method](value);
  } catch {
    /* 旧版宿主或普通浏览器没有该桥接时保持原有行为 */
  }
}

export const setAndroidOrientation = (landscape: boolean) => call("setOrientation", landscape);
export const setAndroidImmersive = (enabled: boolean) => call("setImmersive", enabled);
export const setAndroidSystemBarsLight = (light: boolean) => call("setSystemBarsLight", light);
export const setAndroidKeepScreenOn = (enabled: boolean) => call("setKeepScreenOn", enabled);

/**
 * 写入系统剪贴板。Android WebView 对 async Clipboard API 有焦点与来源限制，
 * 优先走原生 ClipboardManager；桌面端继续使用浏览器剪贴板。
 */
export async function copyText(text: string): Promise<void> {
  const native = bridge();
  if (native) {
    let copied = false;
    try {
      copied = native.copyText(text);
    } catch {
      copied = false;
    }
    if (copied) return;
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  throw new Error("当前环境无法使用剪贴板");
}
