// Routes that render their own footer (Landing.module.css-based pages) and should
// get the shared <Footer /> injected by the root layout instead of duplicating it inline.
const SHARED_FOOTER_ROUTES = ['/', '/about', '/contact', '/privacy-policy', '/terms-of-service', '/care-guide'];
const APP_SHELL_PREFIXES = ['/dashboard', '/plant-doctor', '/ai-doctor', '/scan', '/explore', '/rituals', '/care', '/journal', '/remedies', '/you', '/plant', '/settings', '/community', '/subscription', '/rewards', '/garden-manager', '/vacation', '/space', '/my-plants'];

export function isPublicMarketingRoute(pathname: string): boolean {
  return SHARED_FOOTER_ROUTES.includes(pathname.replace(/\/+$/, '') || '/');
}

export function isAppShellRoute(pathname: string): boolean {
  return APP_SHELL_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(prefix + '/'));
}

// Everything that belongs to one person's garden. The website, shop and help pages stay public.
const PRIVATE_PREFIXES = [...APP_SHELL_PREFIXES, '/pause', '/buddies'];

export function isPrivateRoute(pathname: string): boolean {
  return PRIVATE_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(prefix + '/'));
}
