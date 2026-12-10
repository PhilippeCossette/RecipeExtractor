import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Column<T> = { header: string; cell: (row: T) => ReactNode; align?: "right" };

/**
 * A titled card with a simple table, for the admin page.
 * `bare`: just the table (for a card that has its own header).
 */
export function CostTable<T>({ title, rows, columns, empty = "Nothing yet.", bare }: {
  title: string;
  rows: T[];
  columns: Column<T>[];
  empty?: string;
  bare?: boolean;
}) {
  const table =
    rows.length === 0 ? (
      <p className="text-muted-foreground px-6 text-sm sm:px-0">{empty}</p>
    ) : (
      <Table aria-label={title}>
        <TableHeader>
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c.header} className={c.align === "right" ? "text-right" : undefined}>
                {c.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={i}>
              {columns.map((c) => (
                <TableCell key={c.header} className={c.align === "right" ? "text-right tabular-nums" : undefined}>
                  {c.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  if (bare) return table;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{table}</CardContent>
    </Card>
  );
}
