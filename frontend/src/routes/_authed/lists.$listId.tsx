import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { StackPage } from "@/components/CardStack";
import { ListForm } from "@/components/lists/ListForm";
import { ListIcon } from "@/components/lists/ListIcon";
import { listColorClass, listColorKey, type ListColor } from "@/components/lists/listColors";
import { RecipeCard } from "@/components/RecipeCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  useDeleteList,
  useList,
  useLists,
  useSetRecipeInList,
  useUpdateList,
} from "@/hooks/useLists";
import type { RecipeListDetail } from "@/types/list";
import { recipesLabel } from "@/utils";

export const Route = createFileRoute("/_authed/lists/$listId")({
  component: ListPage,
});

/** One list, opened from its card on /lists: its recipes as cards, Edit, Delete, and Remove on each recipe. */
function ListPage() {
  const { listId } = Route.useParams();
  const list = useList(listId);
  const remove = useSetRecipeInList();

  // Colour and cover come from the lists already loaded for /lists, so the page matches its card.
  const lists = useLists();
  const index = lists.data?.findIndex((l) => l.id === listId) ?? -1;
  const summary = index >= 0 ? lists.data?.[index] : undefined;
  const l = list.data;
  // The list's own colour, or the one for its position (same as its card on /lists).
  const color = l?.color ?? summary?.color;

  return (
    <StackPage
      backTo="/lists"
      title={l?.name ?? summary?.name ?? "List"}
      subtitle={l ? recipesLabel(l.recipes.length) : "Loading..."}
      color={listColorClass(color, index >= 0 ? index : 1)}
      leading={<ListIcon coverImage={summary?.coverImage} />}
      actions={
        l?.permissions.edit ? (
          <ListActions list={l} color={listColorKey(color, index >= 0 ? index : 1)} />
        ) : null
      }
    >
      {list.isError ? (
        <p className="text-destructive text-sm">{list.error.message}</p>
      ) : null}
      {list.isPending ? (
        <p className="text-sm font-semibold text-ink/70">Loading recipes...</p>
      ) : null}

      {l?.recipes.length === 0 ? (
        <p className="text-sm font-semibold text-ink/70">
          No recipes in this list yet. Open "All recipes" and use "Add to list".
        </p>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
        {l?.recipes.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            actions={
              l.permissions.edit ? (
                <Button
                  variant="destructive"
                  size="xl"
                  disabled={
                    remove.isPending && remove.variables?.recipeId === recipe.id
                  }
                  onClick={() =>
                    remove.mutate({
                      listId: l.id,
                      recipeId: recipe.id,
                      inList: false,
                    })
                  }
                >
                  Remove
                </Button>
              ) : null
            }
          />
        ))}
      </div>
    </StackPage>
  );
}

/** Edit (name, description, colour) and, for the owner, Delete. */
function ListActions({ list, color }: { list: RecipeListDetail; color: ListColor }) {
  const update = useUpdateList(list.id);
  const [editing, setEditing] = useState(false);

  return (
    <>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            Edit
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit list</DialogTitle>
          </DialogHeader>
          <ListForm
            initial={{ name: list.name, description: list.description ?? "", color }}
            submitLabel="Save"
            onSave={(values) => update.mutateAsync(values)}
            onDone={() => setEditing(false)}
          />
        </DialogContent>
      </Dialog>
      {list.permissions.isOwner ? (
        <DeleteListButton listId={list.id} name={list.name} />
      ) : null}
    </>
  );
}

/** Delete with a confirmation popup, then back to /lists. The recipes stay saved. */
function DeleteListButton({ listId, name }: { listId: string; name: string }) {
  const navigate = useNavigate();
  const del = useDeleteList({ leave: () => navigate({ to: "/lists" }) });

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Delete
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete "{name}"?</DialogTitle>
          <DialogDescription>
            The list goes away. Its recipes stay in your saved recipes.
          </DialogDescription>
        </DialogHeader>
        {del.isError ? (
          <p className="text-destructive text-sm">{del.error.message}</p>
        ) : null}
        <DialogFooter>
          <Button
            variant="destructive-solid"
            disabled={del.isPending}
            onClick={() => del.mutate(listId)}
          >
            {del.isPending ? "Deleting..." : "Delete list"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
