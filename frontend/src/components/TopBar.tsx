import type { ReactNode } from "react";
import { useRouteContext, type LinkProps } from "@tanstack/react-router";
import { BackButton } from "@/components/BackButton";
import { ProfileMenu } from "@/components/ProfileMenu";

/**
 * The top of a signed-in page: back button on the left (only when `backTo` is given), the page's
 * title in the middle, the profile button on the right.
 *
 *   <TopBar title="Lists" />
 *   <TopBar title={list.name} backTo="/lists" />
 *
 * `backTo`: where the back button goes when there's no previous page in the app (opened from a
 * link or a refresh); otherwise it goes back to wherever you came from.
 */
export function TopBar({ title, backTo }: { title: ReactNode; backTo?: LinkProps["to"] }) {
  const { session } = useRouteContext({ from: "/_authed" });

  return (
    // Same-width side columns keep the title centred whether or not there's a back button
    <header className="grid w-full grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
      <div>{backTo ? <BackButton to={backTo} history /> : null}</div>
      <h1 className="truncate text-center text-xl">{title}</h1>
      <ProfileMenu user={session.user} />
    </header>
  );
}
