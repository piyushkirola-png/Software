import {
  Search,
  User,
  ShoppingCart,
  Phone,
  ShieldCheck,
  LogOut,
  LayoutDashboard,
  Menu,
  X,
  Loader2,
  LogOut as LogoutIcon,
} from "lucide-react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthContext } from "../../lib/AuthContext";
import { useCartCount } from "../../api/queries/useCart";
import { useProductSearch } from "../../api/queries/useProducts";
import { resolveImageUrl } from "../../lib/upload";
import { notify } from "../ui/toast";

const navItems = [
  {
    label: "WINDOWS",
    to: "/products/category/windows",
    icon: "/variant/window1.png",
  },
  {
    label: "OFFICE",
    to: "/products/category/office",
    icon: "/variant/office.png",
  },
  {
    label: "WINDOWS SERVER",
    to: "/products/category/windows-server",
    icon: "/variant/window2.png",
  },
  {
    label: "ANTIVIRUS",
    to: "/products/category/antivirus",
    icon: "/variant/antivirus.png",
  },
  {
    label: "ABOUT US",
    to: "/about-us",
    icon: "/variant/aboutus.png"
  },
  {
    label: "CONTACT US",
    to: "/contact-us",
    icon: "/variant/mail.png"
  },
];

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const q = query.trim();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <span key={i} className="font-extrabold text-black">
            {part}
          </span>
        ) : (
          <span key={i} className="font-normal text-gray-500">
            {part}
          </span>
        ),
      )}
    </>
  );
}

export default function Header() {
  const nav = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user, logout } = useAuthContext();
  const { data: cartCount = 0 } = useCartCount();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const userMenuCloseTimer = useRef<number | null>(null);

  const dashboardHref =
    user?.role === "ADMIN" ? "/admin/dashboard" : "/user/dashboard";

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const { data: searchData, isFetching: searchLoading } = useProductSearch(
    debouncedQuery,
    0,
    5,
  );
  const suggestions = searchData?.content || [];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setUserMenuOpen(false);
    setMobileOpen(false);
    setShowSuggestions(false);
    setSearchQuery("");
    setDebouncedQuery("");
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setUserMenuOpen(false);
      }
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowSuggestions(false);
        setConfirmLogoutOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, []);

  useEffect(() => {
    const lock = mobileOpen || confirmLogoutOpen;
    document.body.style.overflow = lock ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen, confirmLogoutOpen]);

  const cancelUserMenuClose = () => {
    if (userMenuCloseTimer.current !== null) {
      window.clearTimeout(userMenuCloseTimer.current);
      userMenuCloseTimer.current = null;
    }
  };

  const openUserMenu = () => {
    cancelUserMenuClose();
    setUserMenuOpen(true);
  };

  const scheduleUserMenuClose = () => {
    cancelUserMenuClose();
    userMenuCloseTimer.current = window.setTimeout(() => {
      setUserMenuOpen(false);
      userMenuCloseTimer.current = null;
    }, 150);
  };

  const openLogoutConfirm = () => {
    setUserMenuOpen(false);
    setConfirmLogoutOpen(true);
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setConfirmLogoutOpen(false);
      notify.success("Logged out successfully");
      nav("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const submitSearch = () => {
    const q = searchQuery.trim();
    if (!q) return;
    setShowSuggestions(false);
    nav(`/products?q=${encodeURIComponent(q)}`);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setDebouncedQuery("");
    setShowSuggestions(false);
  };

  return (
    <>
      <header
        className={`bg-white sticky top-0 z-40 transition-shadow ${scrolled ? "shadow-card" : "border-b border-gray-100"
          }`}
      >
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden w-9 h-9 rounded-lg hover:bg-soft flex items-center justify-center shrink-0"
            aria-label="Open menu"
          >
            <Menu size={20} className="text-navy" />
          </button>

          <Link to="/" className="flex items-center gap-2 shrink-0">
            <img
              src="/assets/logo.png"
              alt="Softora"
              className="h-11 w-auto object-contain"
            />
            <div className="leading-tight hidden sm:block">
              <div className="font-extrabold text-navy text-xl tracking-tight">
                Softora
              </div>
            </div>
          </Link>

          {/* Search */}
          <div
            ref={searchWrapRef}
            className="flex-1 max-w-[720px] relative min-w-0 ml-4 lg:ml-10"
          >
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => {
                if (searchQuery.trim()) setShowSuggestions(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitSearch();
              }}
              placeholder="Search for products..."
              className="w-full pl-10 pr-10 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/10 transition-all"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full hover:bg-gray-100 text-gray-400 flex items-center justify-center transition"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}

            {showSuggestions && searchQuery.trim() && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-xl border border-gray-100 shadow-xl z-50 overflow-hidden">
                {searchLoading && suggestions.length === 0 && (
                  <div className="px-4 py-6 text-center">
                    <Loader2 className="h-4 w-4 animate-spin text-brand mx-auto" />
                  </div>
                )}

                {!searchLoading && suggestions.length === 0 && (
                  <div className="px-4 py-6 text-center text-xs text-muted">
                    No products found for "{searchQuery}"
                  </div>
                )}

                {suggestions.length > 0 && (
                  <ul className="max-h-[420px] overflow-y-auto">
                    {suggestions.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setShowSuggestions(false);
                            setSearchQuery("");
                            setDebouncedQuery("");
                            nav(`/product/${p.slug}`);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-soft text-left transition"
                        >
                          <div className="w-10 h-10 rounded-lg bg-soft border border-gray-100 flex items-center justify-center overflow-hidden shrink-0">
                            <img
                              src={resolveImageUrl(p.thumbnailUrl)}
                              alt=""
                              className="max-h-full max-w-full object-contain p-1"
                              onError={(e) => {
                                (
                                  e.currentTarget as HTMLImageElement
                                ).style.display = "none";
                              }}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm leading-snug line-clamp-2">
                              <Highlight
                                text={p.title}
                                query={searchQuery}
                              />
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                    <li>
                      <button
                        type="button"
                        onClick={submitSearch}
                        className="w-full text-center px-4 py-2.5 text-xs font-bold text-brand hover:bg-brand/5 border-t border-gray-100 transition"
                      >
                        See all results for "{searchQuery}" →
                      </button>
                    </li>
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 hidden xl:block" />

          {/* Secure Checkout */}
          <div className="hidden xl:flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2 shrink-0">
            <ShieldCheck size={16} className="text-success" />
            <span className="text-[10px] font-bold text-muted leading-tight">
              SECURE
              <br />
              CHECKOUT
            </span>
          </div>

          {/* Sales & Support */}
          <div className="hidden xl:flex items-center gap-2 border border-gray-200 rounded-xl px-3 py-2 shrink-0 transition-all hover:border-blue-500 hover:shadow-[0_4px_14px_rgba(0,0,0,0.08)] cursor-pointer">
            <div className="w-9 h-9 rounded-full bg-brand flex items-center justify-center text-white">
              <Phone size={16} />
            </div>
            <div className="leading-tight">
              <div className="text-[10px] text-muted font-semibold">
                SALES &amp; SUPPORT
              </div>
              <div className="text-sm font-bold text-navy">+91 9911611207</div>
            </div>
          </div>

          {/* User */}
          {isAuthenticated ? (
            <div
              ref={userMenuRef}
              className="relative shrink-0"
              onMouseEnter={openUserMenu}
              onMouseLeave={scheduleUserMenuClose}
            >
              <button
                type="button"
                className="flex items-center gap-1.5 text-sm font-semibold text-navy hover:text-brand transition-colors"
              >
                <User size={18} />
                <span className="hidden md:inline">
                  {user?.name?.split(" ")[0] || "ACCOUNT"}
                </span>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-11 w-48 bg-white border border-gray-100 rounded-xl shadow-cardHover py-1 z-50">
                  <Link
                    to={dashboardHref}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy hover:bg-soft"
                  >
                    <LayoutDashboard size={14} /> Dashboard
                  </Link>
                  <button
                    onClick={openLogoutConfirm}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50"
                  >
                    <LogOut size={14} /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1.5 text-sm font-semibold text-navy hover:text-brand shrink-0 transition-colors"
            >
              <User size={18} />
              <span className="hidden md:inline">LOGIN</span>
            </Link>
          )}

          {/* Cart */}
          <Link
            to="/cart"
            className="relative flex items-center gap-1.5 text-sm font-semibold text-navy hover:text-brand shrink-0 transition-colors"
          >
            <ShoppingCart size={18} />
            <span className="hidden md:inline">CART</span>
            {cartCount > 0 && (
              <span className="absolute -top-2 -right-2 md:-right-3 bg-brand text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            )}
          </Link>
        </div>

        {/* Desktop nav */}
        <nav className="hidden lg:block border-t border-gray-100">
          <div className="max-w-7xl mx-auto px-4 flex items-center justify-center gap-8 py-3 text-sm font-semibold text-navy">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="relative flex items-center gap-2 hover:text-brand transition-colors group py-1"
              >
                <img
                  src={item.icon}
                  alt=""
                  className="w-5 h-5 object-contain"
                />
                {item.label}
                <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-brand scale-x-0 group-hover:scale-x-100 origin-left transition-transform" />
              </Link>
            ))}
          </div>
        </nav>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/40"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="absolute top-0 left-0 bottom-0 w-80 max-w-[85vw] bg-white flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
              <Link to="/" onClick={() => setMobileOpen(false)}>
                <img
                  src="/assets/logo.png"
                  alt="Softora"
                  className="h-9 w-auto object-contain"
                />
              </Link>
              <button
                onClick={() => setMobileOpen(false)}
                className="w-9 h-9 rounded-lg hover:bg-soft flex items-center justify-center"
                aria-label="Close menu"
              >
                <X size={18} className="text-navy" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-4 space-y-1">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-soft text-sm font-semibold text-navy"
                >
                  <img
                    src={item.icon}
                    alt=""
                    className="w-5 h-5 object-contain"
                  />
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="border-t border-gray-100 p-4">
              {isAuthenticated ? (
                <>
                  <Link
                    to={dashboardHref}
                    onClick={() => setMobileOpen(false)}
                    className="w-full flex items-center justify-center gap-2 bg-brand hover:bg-brand-dark text-white text-sm font-bold py-3 rounded-xl mb-2"
                  >
                    <LayoutDashboard size={16} /> Dashboard
                  </Link>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      openLogoutConfirm();
                    }}
                    className="w-full flex items-center justify-center gap-2 text-red-500 hover:bg-red-50 text-sm font-bold py-3 rounded-xl"
                  >
                    <LogOut size={16} /> Logout
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full flex items-center justify-center gap-2 bg-brand hover:bg-brand-dark text-white text-sm font-bold py-3 rounded-xl"
                >
                  <User size={16} /> Login / Sign up
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Logout confirm dialog */}
      {createPortal(
        <AnimatePresence>
          {confirmLogoutOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
              onClick={() => !loggingOut && setConfirmLogoutOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.96, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.96, opacity: 0, y: 10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-red-50 text-red-500 flex items-center justify-center shrink-0">
                    <LogoutIcon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-bold text-navy">
                      Log out?
                    </h3>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      You'll need to sign in again to access your dashboard.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2.5 mt-6">
                  <button
                    type="button"
                    onClick={() => setConfirmLogoutOpen(false)}
                    disabled={loggingOut}
                    className="flex-1 rounded-xl px-4 py-2.5 border-2 border-gray-200 text-navy text-sm font-bold transition-all hover:border-blue-500 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmLogout}
                    disabled={loggingOut}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-all disabled:opacity-60"
                  >
                    {loggingOut ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Logging out...
                      </>
                    ) : (
                      <>
                        <LogoutIcon size={14} /> Logout
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}