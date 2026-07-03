export const SCREEN_RECORDING_SETTINGS_URL = 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'

export async function openScreenRecordingSettings(openExternal: (url: string) => Promise<void>) {
  await openExternal(SCREEN_RECORDING_SETTINGS_URL)
  return SCREEN_RECORDING_SETTINGS_URL
}
