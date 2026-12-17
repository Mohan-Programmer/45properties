import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  hash: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  pathname: '/',
  search: '',
  hash: '',
  navigate: () => {},
});

function parseLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  };
}

export function RouterProvider({children}: {children: React.ReactNode}) {
  const [loc, setLoc] = useState(parseLocation);

  useEffect(() => {
    const onPopState = () => {
      setLoc(parseLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (/^(https?:|mailto:|tel:)/.test(to)) {
      window.open(to, '_blank', 'noopener');
      return;
    }

    let url: URL;
    try {
      url = new URL(to, window.location.origin);
    } catch {
      return;
    }
    const targetPath = url.pathname || '/';
    const targetSearch = url.search || '';
    const targetHash = url.hash || '';

    const isSamePage =
      targetPath === window.location.pathname &&
      targetSearch === window.location.search;

    if (!isSamePage || targetHash !== window.location.hash) {
      window.history.pushState({}, '', `${targetPath}${targetSearch}${targetHash}`);
      setLoc({pathname: targetPath, search: targetSearch, hash: targetHash});
    }

    if (targetHash) {
      const rawId = targetHash.slice(1);
      let id = rawId;
      try {
        id = decodeURIComponent(rawId);
      } catch {
        id = rawId;
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const el = document.getElementById(id);
          if (el) {
            el.scrollIntoView({behavior: 'smooth'});
          }
        });
      });
    } else if (!isSamePage) {
      window.scrollTo({top: 0, behavior: 'auto'});
    }
  }, []);

  return (
    <RouterContext.Provider value={{...loc, navigate}}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  return useContext(RouterContext);
}

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  activeMatch?: boolean;
}

export function Link({
  to,
  onClick,
  activeMatch,
  children,
  ...rest
}: LinkProps) {
  const {navigate, pathname, search} = useRouter();
  const isCurrent =
    activeMatch ??
    (to === '/'
      ? pathname === '/' && !search
      : `${pathname}${search}` === to);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    e.preventDefault();
    navigate(to);
  };

  return (
    <a
      href={to}
      onClick={handleClick}
      data-status={isCurrent ? 'active' : undefined}
      aria-current={isCurrent ? 'page' : undefined}
      {...rest}
    >
      {children}
    </a>
  );
}
