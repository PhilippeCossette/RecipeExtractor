import { createFileRoute } from "@tanstack/react-router";
import { CardStack, StackCard } from "@/components/CardStack";
import { ALL_RECIPES_COLOR, AllRecipesIcon, ListIcon } from "@/components/lists/ListIcon";
import { listColorClass } from "@/components/lists/listColors";
import { useLists } from "@/hooks/useLists";
import { useSavedRecipes } from "@/hooks/useSavedRecipes";
import { recipesLabel } from "@/utils";

export const Route = createFileRoute("/_authed/lists/")({
  component: ListsPage,
});

/** The user's lists as a stack of cards. "All recipes" (pinned on top) opens /recipes; each list opens its page. */
function ListsPage() {
  const lists = useLists();
  const saved = useSavedRecipes();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Lists</h1>

      <CardStack>
        <StackCard
          link={{ to: "/recipes" }}
          title="All recipes"
          subtitle={saved.data ? recipesLabel(saved.data.length) : "Loading..."}
          color={ALL_RECIPES_COLOR}
          leading={<AllRecipesIcon />}
        />
        {lists.data?.map((list, i) => (
          <StackCard
            key={list.id}
            link={{ to: "/lists/$listId", params: { listId: list.id } }}
            title={list.name}
            subtitle={recipesLabel(list.recipeCount)}
            color={listColorClass(list.color, i)}
            leading={<ListIcon coverImage={list.coverImage} />}
          />
        ))}
      </CardStack>

      {lists.isPending ? <p className="text-muted-foreground text-sm">Loading lists...</p> : null}
      {lists.isError ? <p className="text-destructive text-sm">{lists.error.message}</p> : null}
      {lists.data?.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No lists yet. Open "All recipes" and use "Add to list" to make one.
        </p>
      ) : null}
    </div>
  );
}
