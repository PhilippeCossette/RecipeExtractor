import { createFileRoute } from "@tanstack/react-router";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useSignOut } from "@/hooks/useSignOut";

export const Route = createFileRoute("/_authed/profile")({
  component: ProfilePage,
});

/** The signed-in user's account, and sign out. */
function ProfilePage() {
  const { session } = Route.useRouteContext();
  const { signOut, signingOut } = useSignOut();
  const { user } = session;

  return (
    <div className="flex flex-col gap-6">
      <TopBar title="Profile" backTo="/home" />
      <div className="page-narrow flex flex-col gap-6">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>{user.name}</CardTitle>
            <CardDescription>{user.email}</CardDescription>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm">
            Member since {new Date(user.createdAt).toLocaleDateString()}
          </CardContent>
          <CardFooter>
            <Button variant="outline" onClick={signOut} disabled={signingOut}>
              {signingOut ? "Signing out..." : "Sign out"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
