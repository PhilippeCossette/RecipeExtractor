import { useState } from "react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { Delete02Icon, PencilEdit02Icon, UserGroupIcon } from "@sketchicon/hugeicons";
import { MoreMenu, MoreMenuItem } from "@/components/MoreMenu";
import { ListForm } from "@/components/lists/ListForm";
import type { ListColor } from "@/components/lists/listColors";
import { AvatarStack } from "@/components/lists/PersonAvatar";
import { ShareListSheet } from "@/components/lists/ShareListSheet";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { listQuery, useDeleteList, useUpdateList } from "@/hooks/useLists";

type ListBasics = { id: string; name: string; description: string | null };

/**
 * A list's "⋯" menu: Share / People for everyone, Edit and Delete for the owner. Each item opens its
 * sheet or popup. The same menu is on the list's card on /lists (`size="card"`) and on its page,
 * next to the search bar (`size="page"`).
 *
 * The share sheet needs the list's people, so they're loaded when the menu opens (instant on the
 * list's page, where they're already loaded).
 * `onDeleted`: where to go after deleting (the list's page goes back to /lists). Runs before the
 * lists refresh, so an open page of the deleted list isn't refetched.
 */
export function ListMenu({
  list,
  color,
  manage,
  currentUserId,
  size = "page",
  onDeleted = async () => {},
}: {
  list: ListBasics;
  color: ListColor;
  /** Owner: can edit, delete and manage sharing. */
  manage: boolean;
  currentUserId: string;
  size?: "page" | "card";
  onDeleted?: () => Promise<unknown>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // enabled only decides when to fetch: data already in the cache is returned either way
  const detail = useQuery({ ...listQuery(list.id), enabled: menuOpen || sharing });
  const people = detail.data?.people ?? [];

  return (
    <>
      <MoreMenu label={`Options for ${list.name}`} size={size} onOpenChange={setMenuOpen}>
        <MoreMenuItem
          icon={UserGroupIcon}
          onSelect={() => setSharing(true)}
          extra={people.length > 1 ? <AvatarStack people={people} /> : null}
        >
          {manage ? "Share" : "People"}
        </MoreMenuItem>
        {manage ? (
          <>
            <MoreMenuItem icon={PencilEdit02Icon} onSelect={() => setEditing(true)}>
              Edit list
            </MoreMenuItem>
            <DropdownMenuSeparator />
            <MoreMenuItem icon={Delete02Icon} destructive onSelect={() => setDeleting(true)}>
              Delete list
            </MoreMenuItem>
          </>
        ) : null}
      </MoreMenu>

      {detail.data ? (
        <ShareListSheet list={detail.data} currentUserId={currentUserId} open={sharing} onOpenChange={setSharing} />
      ) : null}
      {manage ? (
        <>
          <EditListDialog list={list} color={color} open={editing} onOpenChange={setEditing} />
          <DeleteListDialog list={list} open={deleting} onOpenChange={setDeleting} onDeleted={onDeleted} />
        </>
      ) : null}
    </>
  );
}

/** Edit the list's name, description and colour (owner only). */
function EditListDialog({
  list,
  color,
  open,
  onOpenChange,
}: {
  list: ListBasics;
  color: ListColor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateList(list.id);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit list</DialogTitle>
        </DialogHeader>
        <ListForm
          initial={{ name: list.name, description: list.description ?? "", color }}
          submitLabel="Save"
          onSave={(values) => update.mutateAsync(values)}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Delete with a confirmation popup. The recipes stay saved. */
function DeleteListDialog({
  list,
  open,
  onOpenChange,
  onDeleted,
}: {
  list: ListBasics;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => Promise<unknown>;
}) {
  const del = useDeleteList({ leave: onDeleted });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) del.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete "{list.name}"?</DialogTitle>
          <DialogDescription>
            The list goes away for everyone it's shared with. Its recipes stay in your saved recipes.
          </DialogDescription>
        </DialogHeader>
        {del.isError ? <p className="text-destructive text-sm">{del.error.message}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive-solid"
            disabled={del.isPending}
            onClick={() =>
              del.mutate(list.id, {
                onSuccess: () => {
                  toast.success(`Deleted ${list.name}`);
                  onOpenChange(false);
                },
              })
            }
          >
            {del.isPending ? "Deleting..." : "Delete list"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
