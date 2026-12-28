export interface UserAgentData {
  brands: readonly { brand: string }[];
  mobile: boolean;
}

const SUPPORTED_BRANDS = ["Google Chrome", "Microsoft Edge"];

/** Firefox and Safari don't provide this data, so its absence means "not supported". */
export function isSupportedDesktopBrowser(userAgentData: UserAgentData | undefined): boolean {
  if (!userAgentData || userAgentData.mobile) {
    return false;
  }
  return userAgentData.brands.some(({ brand }) => SUPPORTED_BRANDS.includes(brand));
}

export function readUserAgentData(): UserAgentData | undefined {
  return (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
}
