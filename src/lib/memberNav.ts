export const memberNavSignedOut = { href: '/members', label: 'Sign in' };
export const memberNavSignedIn = { href: '/my', label: 'My Bastropia' };

export type MemberNavLink = {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  textContent: string | null;
};

export type MemberNavRoot = {
  querySelectorAll(selector: string): Iterable<MemberNavLink>;
};

/** Static HTML always starts signed out. The browser flips the links after a live check. */
export function memberNavState(signedIn: boolean) {
  return signedIn ? memberNavSignedIn : memberNavSignedOut;
}

export function memberNavIsCurrent(path: string, href: string) {
  if (href === '/my') return path === '/my' || path.startsWith('/my/');
  if (href === '/members') return path === '/members' || path.startsWith('/members/');
  return path === href;
}

export function paintMemberNav(root: MemberNavRoot, signedIn: boolean, path = '') {
  const next = memberNavState(signedIn);
  for (const link of root.querySelectorAll('[data-member-nav-link]')) {
    link.setAttribute('href', next.href);
    link.textContent = next.label;
    if (memberNavIsCurrent(path, next.href)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

export async function refreshMemberNav(
  root: MemberNavRoot,
  fetchImpl: typeof fetch,
  path = '',
) {
  let signedIn = false;
  try {
    const response = await fetchImpl('/api/member-session', { credentials: 'same-origin', cache: 'no-store' });
    if (response.ok) {
      const data = (await response.json()) as { signedIn?: unknown };
      signedIn = Boolean(data?.signedIn);
    }
  } catch {
    signedIn = false;
  }
  paintMemberNav(root, signedIn, path);
}
