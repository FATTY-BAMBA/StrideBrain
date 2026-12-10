/** Identity changes must discard the App Router's cached server layout. */
export function navigateIdentity(url: string) {
  window.location.assign(url);
}
