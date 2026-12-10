import { useState, type ReactNode } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { SketchIcon, type SketchIconProps } from "sketchicon";
import {
  Analytics01Icon,
  ArrowRight01Icon,
  LockPasswordIcon,
  Logout01Icon,
  Mail01Icon,
  Tick02Icon,
  UserIcon,
} from "@sketchicon/hugeicons";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { useAppForm } from "@/hooks/useAppForm";
import { useSignOut } from "@/hooks/useSignOut";
import { authClient, isAdmin } from "@/lib/authClient";
import { clearSession } from "@/lib/sessionQuery";
import {
  EmailSchema,
  NameSchema,
  PasswordChangeSchema,
  type PasswordChangeValues,
} from "@/validators/auth.validator";

export const Route = createFileRoute("/_authed/profile")({
  component: ProfilePage,
});

/** Read the session again (after a change), so the top bar and this page show the new name or email. */
function useRefreshSession() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    clearSession(queryClient);
    await router.invalidate(); // re-runs the _authed guard, which fetches the session again
  };
}

/** The signed-in user's account: who they are, change name / email / password, and sign out. */
function ProfilePage() {
  const { session } = Route.useRouteContext();
  const { signOut, signingOut } = useSignOut();
  const { user } = session;

  return (
    <div className="flex flex-col gap-6">
      <TopBar title="Profile" backTo="/home" />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-4 lg:max-w-5xl">
        {/* Who you are */}
        <section className="flex items-center gap-4 rounded-3xl border-2 border-ink bg-doodle-lemon p-4">
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-paper font-heading text-3xl font-semibold"
          >
            {user.name.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-2xl">{user.name}</h2>
            <p className="truncate text-sm font-semibold text-ink/70">{user.email}</p>
            <p className="text-xs text-ink/60">
              Member since {new Date(user.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
              {isAdmin(session) ? " · Admin" : ""}
            </p>
          </div>
        </section>

        {/* Phones: one after the other. Computers: name and email on the left, password beside them */}
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          <div className="flex flex-col gap-5">
            <NameForm name={user.name} />
            <EmailForm email={user.email} />
          </div>
          <PasswordForm />
        </div>

        {isAdmin(session) ? (
          <Link
            to="/admin"
            search={{ days: 30 }}
            className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-doodle-sky p-4 font-semibold shadow-doodle-sm transition-transform hover:-translate-y-0.5"
          >
            <SketchIcon icon={Analytics01Icon} size={24} roughness={3} aria-hidden />
            <span className="flex-1">
              Admin dashboard
              <span className="block text-xs font-normal text-ink/70">Users, requests and what the API costs</span>
            </span>
            <SketchIcon icon={ArrowRight01Icon} size={20} roughness={3} aria-hidden />
          </Link>
        ) : null}

        <Button variant="outline" size="lg" className="self-start" onClick={signOut} disabled={signingOut}>
          <SketchIcon icon={Logout01Icon} size={20} roughness={3} aria-hidden />
          {signingOut ? "Signing out..." : "Sign out"}
        </Button>
      </div>
    </div>
  );
}

/** One titled block of the profile, with an icon. */
function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: SketchIconProps["icon"];
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border-2 border-ink bg-paper p-4">
      <div className="flex items-start gap-3">
        <SketchIcon icon={icon} size={24} roughness={3} aria-hidden className="mt-0.5 shrink-0" />
        <div>
          <h2 className="text-xl">{title}</h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

/** "Saved" next to the button, for a few seconds after a change went through. */
function useSavedFlag() {
  const [saved, setSaved] = useState(false);
  const flash = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };
  return { saved, flash, clear: () => setSaved(false) };
}

function Saved({ show, children = "Saved" }: { show: boolean; children?: ReactNode }) {
  return show ? (
    <span role="status" className="flex items-center gap-1 text-sm font-semibold text-success">
      <SketchIcon icon={Tick02Icon} size={18} roughness={3} aria-hidden />
      {children}
    </span>
  ) : null;
}

function NameForm({ name }: { name: string }) {
  const refresh = useRefreshSession();
  const { saved, flash, clear } = useSavedFlag();
  const form = useAppForm({
    defaultValues: { name },
    validators: {
      onSubmit: NameSchema,
      onSubmitAsync: async ({ value }) => {
        const { error } = await authClient.updateUser({ name: value.name.trim() });
        return error ? (error.message ?? "Couldn't change your name, try again.") : undefined;
      },
    },
    onSubmit: async () => {
      await refresh();
      flash();
    },
  });

  return (
    <Section icon={UserIcon} title="Name" description="What the people you share lists with see.">
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          clear();
          form.handleSubmit();
        }}
      >
        <form.AppField name="name">
          {(field) => <field.TextField label="Name" hideLabel autoComplete="name" />}
        </form.AppField>
        <form.AppForm>
          <form.FormError />
          <div className="flex items-center gap-3">
            <form.Subscribe selector={(s) => s.values.name.trim() === name}>
              {(unchanged) => <form.SubmitButton label="Save name" pendingLabel="Saving..." disabled={unchanged} />}
            </form.Subscribe>
            <Saved show={saved} />
          </div>
        </form.AppForm>
      </form>
    </Section>
  );
}

function EmailForm({ email }: { email: string }) {
  const refresh = useRefreshSession();
  const { saved, flash, clear } = useSavedFlag();
  const form = useAppForm({
    defaultValues: { email },
    validators: {
      onSubmit: EmailSchema,
      onSubmitAsync: async ({ value }) => {
        const newEmail = value.email.trim().toLowerCase();
        const { error } = await authClient.changeEmail({ newEmail });
        if (error) return error.message ?? "Couldn't change your email, try again.";
        // An address another account already uses is refused without an error, so check it took
        const { data } = await authClient.getSession({ query: { disableCookieCache: true } });
        return data?.user.email === newEmail ? undefined : "That email can't be used. It may belong to another account.";
      },
    },
    onSubmit: async () => {
      await refresh();
      flash();
    },
  });

  return (
    <Section icon={Mail01Icon} title="Email" description="You sign in with it.">
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          clear();
          form.handleSubmit();
        }}
      >
        <form.AppField name="email">
          {(field) => <field.TextField label="Email" hideLabel type="email" autoComplete="email" />}
        </form.AppField>
        <form.AppForm>
          <form.FormError />
          <div className="flex items-center gap-3">
            <form.Subscribe selector={(s) => s.values.email.trim().toLowerCase() === email.toLowerCase()}>
              {(unchanged) => <form.SubmitButton label="Change email" pendingLabel="Saving..." disabled={unchanged} />}
            </form.Subscribe>
            <Saved show={saved} />
          </div>
        </form.AppForm>
      </form>
    </Section>
  );
}

const emptyPasswords: PasswordChangeValues = { currentPassword: "", newPassword: "", confirmPassword: "" };

function PasswordForm() {
  const { saved, flash, clear } = useSavedFlag();
  const form = useAppForm({
    defaultValues: emptyPasswords,
    validators: {
      onSubmit: PasswordChangeSchema,
      onSubmitAsync: async ({ value }) => {
        const { error } = await authClient.changePassword({
          currentPassword: value.currentPassword,
          newPassword: value.newPassword,
          revokeOtherSessions: true,
        });
        if (!error) return undefined;
        return error.code === "INVALID_PASSWORD"
          ? "Your current password isn't right."
          : (error.message ?? "Couldn't change your password, try again.");
      },
    },
    onSubmit: () => {
      form.reset();
      flash();
    },
  });

  return (
    <Section icon={LockPasswordIcon} title="Password" description="Changing it signs you out on your other devices.">
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          clear();
          form.handleSubmit();
        }}
      >
        <form.AppField name="currentPassword">
          {(field) => <field.TextField label="Current password" type="password" autoComplete="current-password" />}
        </form.AppField>
        <form.AppField name="newPassword">
          {(field) => (
            <field.TextField label="New password" type="password" autoComplete="new-password" hint="At least 8 characters." />
          )}
        </form.AppField>
        <form.AppField name="confirmPassword">
          {(field) => <field.TextField label="New password again" type="password" autoComplete="new-password" />}
        </form.AppField>
        <form.AppForm>
          <form.FormError />
          <div className="flex items-center gap-3">
            <form.SubmitButton label="Change password" pendingLabel="Saving..." />
            <Saved show={saved}>Password changed</Saved>
          </div>
        </form.AppForm>
      </form>
    </Section>
  );
}
