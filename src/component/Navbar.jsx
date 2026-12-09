import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, LogIn, ArrowUpRight, Command } from "lucide-react";
import { useNavScrolled } from "../lib/useNavScrolled";
import { navigationSection } from "../lib/navigation";
import { useAuth } from "../lib/useAuth";

const NAV_LINKS = [
  { to: "/", label: "Home", section: "home" },
  { to: "/browse/movie", label: "Movies", section: "movies" },
  { to: "/browse/tv", label: "Series", section: "series" },
];

function Wordmark() {
  return <>Goofy<span>Tube</span></>;
}

function Avatar({ user }) {
  return user.profileImage
    ? <img src={user.profileImage} alt="" width="40" height="40" />
    : <span aria-hidden="true">{(user.name || "?").charAt(0).toUpperCase()}</span>;
}

export default function Navbar() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const scrolled = useNavScrolled();
  const location = useLocation();
  const navigate = useNavigate();
  const section = navigationSection(location.pathname);
  const burgerRef = useRef(null);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const menuDestinationRef = useRef(null);
  const isMac = navigator.platform?.includes("Mac");

  const openSearch = useCallback(() => {
    menuDestinationRef.current = "search";
    setMobileOpen(false);
    if (location.pathname === "/search") document.getElementById("title-search")?.focus();
    else navigate("/search", { state: { focusSearch: true } });
  }, [location.pathname, navigate]);

  const followMenuLink = () => {
    menuDestinationRef.current = "navigate";
    setMobileOpen(false);
  };

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const onChange = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    menuDestinationRef.current = null;
    const dialog = dialogRef.current;
    const opener = burgerRef.current;
    const previousOverflow = document.body.style.overflow;
    // Keep background content out of both pointer and keyboard navigation.
    const background = [...dialog.parentElement.children]
      .filter((element) => element !== dialog)
      .map((element) => ({ element, inert: element.inert }));
    background.forEach(({ element }) => { element.inert = true; });
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });

    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const controls = [...dialog.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]')]
        .filter((element) => element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!controls.length) { event.preventDefault(); dialog.focus(); return; }
      if (!dialog.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      background.forEach(({ element, inert }) => { element.inert = inert; });
      window.removeEventListener("keydown", onKey);
      if (menuDestinationRef.current === "search") document.getElementById("title-search")?.focus();
      else if (!menuDestinationRef.current && opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if ((event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openSearch]);

  const current = (link) => section === link.section
    ? location.pathname === link.to ? "page" : "location"
    : undefined;
  const signInFrom = { from: `${location.pathname}${location.search}${location.hash}` };

  return (
    <>
      <div className="site-nav-shell">
        <header className="site-nav" data-scrolled={scrolled}>
          <Link to="/" className="site-wordmark" aria-label="Goofy Tube home"><Wordmark /></Link>
          <nav className="site-nav-links" aria-label="Primary">
            {NAV_LINKS.map((link) => <Link key={link.to} to={link.to} className="site-nav-link" aria-current={current(link)}>{link.label}</Link>)}
          </nav>
          <div className="site-nav-actions">
            <button type="button" onClick={openSearch} aria-label="Search movies and series" aria-keyshortcuts="Meta+K Control+K /" className="site-nav-search" data-active={location.pathname.startsWith("/search")}>
              <Search size={18} aria-hidden="true" />
              <span className="site-search-label"><span>Search</span><span className="site-search-detail"> movies &amp; series</span></span>
              <kbd aria-hidden="true">{isMac ? <Command size={11} /> : "Ctrl+"}K</kbd>
            </button>
            {user ? (
              <Link to="/profile" className="site-nav-avatar site-nav-account" aria-label={`Open ${user.name || "your"} profile`} aria-current={location.pathname === "/profile" ? "page" : undefined}><Avatar user={user} /></Link>
            ) : (
              <Link to="/signin" state={signInFrom} className="site-nav-signin site-nav-account"><LogIn size={16} aria-hidden="true" />Sign in</Link>
            )}
            <button type="button" ref={burgerRef} onClick={() => setMobileOpen(true)} className="site-nav-menu-button" aria-label="Open menu" aria-expanded={mobileOpen} aria-controls="mobile-menu">
              <span className="gt-burger" data-open={mobileOpen} aria-hidden="true"><span /><span /><span /></span>
            </button>
          </div>
        </header>
      </div>

      {mobileOpen && <div id="mobile-menu" ref={dialogRef} tabIndex={-1} className="gt-menu-overlay site-mobile-menu" role="dialog" aria-modal="true" aria-label="Navigation menu">
        <div className="gt-menu-glow pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="site-menu-header">
          <Link to="/" onClick={followMenuLink} className="site-wordmark" aria-label="Goofy Tube home"><Wordmark /></Link>
          <button type="button" ref={closeRef} onClick={() => setMobileOpen(false)} aria-label="Close menu" className="site-menu-close">
            <span className="gt-burger" data-open="true" aria-hidden="true"><span /><span /><span /></span>
          </button>
        </div>
        <nav className="site-menu-navigation" aria-label="Mobile">
          {NAV_LINKS.map((link, index) => <div key={link.to}>
            <Link to={link.to} onClick={followMenuLink} aria-current={current(link)} className="gt-menu-item site-menu-link" style={{ "--item-delay": `${60 + index * 50}ms` }}>
              <span className="site-menu-index" aria-hidden="true">0{index + 1}</span><span className="site-menu-label">{link.label}</span><ArrowUpRight size={21} aria-hidden="true" />
            </Link>
            <div className="gt-menu-rule h-px bg-hairline" style={{ "--item-delay": `${60 + index * 50}ms` }} aria-hidden="true" />
          </div>)}
          <button type="button" onClick={openSearch} className="gt-menu-item site-menu-search" style={{ "--item-delay": "210ms" }} aria-label="Search movies and series">
            <Search size={18} aria-hidden="true" /><span>Search titles…</span>
          </button>
        </nav>
        <div className="site-menu-account">
          {user ? <Link to="/profile" onClick={followMenuLink} className="gt-menu-item site-menu-profile" style={{ "--item-delay": "260ms" }}>
            <span className="site-nav-avatar"><Avatar user={user} /></span><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{user.name || "Your profile"}</span><span className="block text-xs text-muted">Profile &amp; watch list</span></span><ArrowUpRight size={18} aria-hidden="true" />
          </Link> : <Link to="/signin" state={signInFrom} onClick={followMenuLink} className="gt-menu-item site-menu-signin" style={{ "--item-delay": "260ms" }}><LogIn size={18} aria-hidden="true" />Sign in</Link>}
        </div>
      </div>}
    </>
  );
}
