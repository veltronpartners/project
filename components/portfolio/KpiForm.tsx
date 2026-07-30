"use client";

import { useActionState } from "react";
import { addKpi, type FormState } from "@/app/(portal)/portfolio/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PortfolioKpi } from "@/types";

export function KpiForm({ portfolioId, topLevelKpis }: { portfolioId: string; topLevelKpis: PortfolioKpi[] }) {
  const action = addKpi.bind(null, portfolioId);
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, undefined);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 rounded-md border border-border p-3">
      <div className="space-y-1">
        <Label htmlFor="kpi_name">KPI name</Label>
        <Input id="kpi_name" name="kpi_name" required className="w-40" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="target">Target</Label>
        <Input id="target" name="target" className="w-28" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="current_value">Current</Label>
        <Input id="current_value" name="current_value" className="w-28" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="unit">Unit</Label>
        <Input id="unit" name="unit" className="w-20" />
      </div>
      {topLevelKpis.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="parent_kpi_id">Group under (optional)</Label>
          <Select name="parent_kpi_id">
            <SelectTrigger id="parent_kpi_id" className="w-48">
              <SelectValue placeholder="None — top-level KPI" />
            </SelectTrigger>
            <SelectContent>
              {topLevelKpis.map((k) => (
                <SelectItem key={k.id} value={k.id}>{k.kpi_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add KPI"}
      </Button>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
