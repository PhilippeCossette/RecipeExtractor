import { Link } from "@tanstack/react-router";
import { SketchIcon } from "sketchicon";
import { Analytics01Icon, Logout01Icon, UserCircleIcon, UserIcon } from "@sketchicon/hugeicons";
import { TOP_ICON_BUTTON } from "@/components/BackButton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/hooks/useSignOut";

type ProfileUser = { name: string; email: string; role?: string | null };

/**
 * Icon-only profile button for the top bar. Opens a dropdown with who you're signed in as,
 * a link to the profile (and the admin dashboard for admins), and sign out.
 */
export function ProfileMenu({ user }: { user: ProfileUser }) {
  const { signOut, signingOut } = useSignOut();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Your profile" className={TOP_ICON_BUTTON}>
        <SketchIcon icon={UserCircleIcon} size={26} roughness={3} aria-hidden />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <div className="px-3 py-2">
          <span className="block truncate font-heading font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <SketchIcon icon={UserIcon} size={20} roughness={3} aria-hidden />
            Profile
          </Link>
        </DropdownMenuItem>
        {user.role === "admin" ? (
          <DropdownMenuItem asChild>
            <Link to="/admin" search={{ days: 30 }}>
              <SketchIcon icon={Analytics01Icon} size={20} roughness={3} aria-hidden />
              Admin
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          variant="destructive"
          disabled={signingOut}
          // Keep the menu open so "Signing out..." shows until we leave the page
          onSelect={(e) => {
            e.preventDefault();
            signOut();
          }}
        >
          <SketchIcon icon={Logout01Icon} size={20} roughness={3} aria-hidden />
          {signingOut ? "Signing out..." : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
