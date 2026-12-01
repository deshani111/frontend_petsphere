"use client";

import { usePathname } from "next/navigation";

import { SiteFooter, SiteHeader } from "./site-chrome";
import SitterSidebar from "../../app/sitter/Sidebar";
import { OwnerSidebar } from "../owner-dashboard/owner-sidebar";
import { DashboardTopbar } from "../dashboard/dashboard-topbar";
import { ThemeProvider } from "./theme-provider";

function LayoutShellContent({
  children,
  isAuthenticated,
  userRole,
  userName = "",
}) {
  const pathname = usePathname() || "";

  const isAuthPage =
    pathname === "/register" ||
    pathname === "/login" ||
    pathname === "/verify-email" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  const hideMarketplaceNavigation =
    pathname.startsWith("/marketplace/");

  const hideChrome =
    pathname === "/design-preview/bookings" ||
    pathname.startsWith("/design-preview/payments") ||
    pathname.startsWith("/design-preview/booking-form") ||
    pathname.startsWith("/sitter") ||
    pathname.startsWith("/admin") ||
    hideMarketplaceNavigation;

  const isMarketplaceRoute =
    pathname === "/marketplace" ||
    pathname === "/marketplace/new" ||
    pathname === "/marketplace/my-ads" ||
    (/^\/marketplace\/[^/]+$/.test(pathname) &&
      pathname !== "/marketplace/new" &&
      pathname !== "/marketplace/my-ads");

  const isBlogRoute =
    pathname === "/blog" || pathname.startsWith("/blog/");

  // Blog pages for pet sitters use the sitter dashboard layout.
  if (isBlogRoute && userRole === "pet_sitter") {
    return (
      <div className="marketplace-sitter-shell">
        <SitterSidebar />

        <div className="marketplace-dashboard-main marketplace-sitter-content">
          <DashboardTopbar
            userName={userName}
            variant="marketplace"
          />

          <main>{children}</main>
        </div>
      </div>
    );
  }

  // Blog pages for pet owners use the owner dashboard layout.
  if (isBlogRoute && userRole === "pet_owner") {
    return (
      <div className="marketplace-owner-shell">
        <OwnerSidebar />

        <div className="marketplace-dashboard-main marketplace-owner-content">
          <DashboardTopbar
            userName={userName}
            variant="marketplace"
          />

          <main>{children}</main>
        </div>
      </div>
    );
  }

  // Marketplace pages for pet sitters.
  if (isMarketplaceRoute && userRole === "pet_sitter") {
    return (
      <div className="marketplace-sitter-shell">
        <SitterSidebar />

        <div className="marketplace-dashboard-main marketplace-sitter-content">
          <DashboardTopbar
            userName={userName}
            variant="marketplace"
          />

          <main>{children}</main>
        </div>
      </div>
    );
  }

  // Marketplace pages for pet owners.
  if (isMarketplaceRoute && userRole === "pet_owner") {
    return (
      <div className="marketplace-owner-shell">
        <OwnerSidebar />

        <div className="marketplace-dashboard-main marketplace-owner-content">
          <DashboardTopbar
            userName={userName}
            variant="marketplace"
          />

          <main>{children}</main>
        </div>
      </div>
    );
  }

  // Login, registration, and email verification pages.
  if (isAuthPage) {
    return (
      <div
        className={`auth-layout${
          pathname === "/register"
            ? " auth-layout-scroll"
            : ""
        }`}
      >
        <SiteHeader
          isAuthenticated={isAuthenticated}
          userRole={userRole}
          userName={userName}
        />

        {children}
      </div>
    );
  }

  // Sitter and owner pages have their own navigation/layout.
  if (hideChrome || pathname.startsWith("/owner")) {
    if (hideMarketplaceNavigation) {
      return (
        <>
          <SiteHeader
            isAuthenticated={isAuthenticated}
            hideNavigation
          />

          {children}
        </>
      );
    }

    return <>{children}</>;
  }

  // All normal public pages.
  return (
    <>
      <SiteHeader
        isAuthenticated={isAuthenticated}
        userRole={userRole}
        userName={userName}
      />

      {children}

      <SiteFooter
        isAuthenticated={isAuthenticated}
        userRole={userRole}
      />
    </>
  );
}

export default function LayoutShell(
  props
) {
  return (
    <ThemeProvider>
      <LayoutShellContent {...props} />
    </ThemeProvider>
  );
}
