"use client";

import { useState } from "react";
import { saveDiligenceDomain } from "@/app/(portal)/intake/actions";
import { DOMAIN_LABELS, type DiligenceDomain } from "@/lib/vcore";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const SCORE_OPTIONS = [1, 2, 3, 4, 5];

export function DiligenceDomainRow({
  engagementId,
  domain,
  score,
  redFlag,
  findings,
  readOnly,
}: {
  engagementId: string;
  domain: DiligenceDomain;
  score: number | null;
  redFlag: boolean;
  findings: string | null;
  readOnly: boolean;
}) {
  const [text, setText] = useState(findings ?? "");

  return (
    <div
      className={cn(
        "rounded-md border p-3",
        redFlag ? "border-danger/40 bg-danger/5" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-foreground">
          {DOMAIN_LABELS[domain]}
          {domain === "legal" && <span className="ml-1.5 text-xs font-normal text-text-muted">(gate)</span>}
        </span>
        <div className="flex items-center gap-3">
          <Select
            defaultValue={score ? String(score) : undefined}
            disabled={readOnly}
            onValueChange={(value) => saveDiligenceDomain(engagementId, domain, { score: Number(value) })}
          >
            <SelectTrigger className="w-24">
              <SelectValue placeholder="Score" />
            </SelectTrigger>
            <SelectContent>
              {SCORE_OPTIONS.map((s) => (
                <SelectItem key={s} value={String(s)}>
                  {s} / 5
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1.5">
            <Checkbox
              id={`${domain}-red-flag`}
              defaultChecked={redFlag}
              disabled={readOnly}
              onCheckedChange={(checked) => saveDiligenceDomain(engagementId, domain, { red_flag: checked === true })}
            />
            <Label htmlFor={`${domain}-red-flag`} className="text-xs text-danger">
              Red flag
            </Label>
          </div>
        </div>
      </div>
      <Textarea
        className="mt-2"
        placeholder="Findings"
        rows={1}
        value={text}
        disabled={readOnly}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => saveDiligenceDomain(engagementId, domain, { findings: text })}
      />
    </div>
  );
}
