import { Ellipsis, Lock, LockOpen, Pencil, Play, Save, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function WorkflowHeader({
  onSave,
  onRun,
  onDelete,
  onDuplicate,
  onExport,
  onRename,
  locked,
  onToggleLock,
  running,
  workflowName,
  version,
}: {
  onSave: () => void;
  onRun: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onRename: () => void;
  locked: boolean;
  onToggleLock: () => void;
  running: boolean;
  workflowName: string;
  version: string;
}) {
  return (
    <header className="workflow-header-glass app-topbar-glass sticky top-3 z-[110] mx-3 mt-3 flex min-h-[78px] flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5 md:px-5">
      <div className="min-w-[190px] flex-1">
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span>workflows</span>
          <span>&gt;</span>
          <span>canvas</span>
          <span>&gt;</span>
          <span className="text-foreground/75">{workflowName}</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <h1 className="truncate text-base font-semibold text-foreground">{workflowName}</h1>
          <button
            type="button"
            onClick={onRename}
            disabled={locked}
            aria-label="Rename workflow"
            className="rounded p-1 text-muted-foreground hover:!bg-transparent hover:!text-muted-foreground"
          >
            <Pencil className="size-3.5" />
          </button>
          <span className="mono rounded-full border border-border bg-muted px-2 py-0.5 text-[9px] text-muted-foreground">
            v{version}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleLock}
          aria-pressed={!locked}
          className="h-8 gap-1.5 border border-white/60 bg-white/25 px-3 text-foreground shadow-none hover:!bg-white/25 hover:!text-foreground"
        >
          {locked ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
          {locked ? "Locked" : "Editing"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="h-8 gap-1.5 border border-destructive/30 bg-white/25 px-3 text-destructive shadow-none hover:!bg-white/25 hover:!text-destructive"
        >
          <Trash2 className="size-3.5" /> Delete
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="More workflow actions"
              className="size-8 border border-white/60 bg-white/25 text-muted-foreground shadow-none hover:!bg-white/25 hover:!text-muted-foreground"
            >
              <Ellipsis className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="border-border bg-popover text-popover-foreground"
          >
            <DropdownMenuItem onClick={onDuplicate}>Duplicate workflow</DropdownMenuItem>
            <DropdownMenuItem onClick={onExport}>Export JSON</DropdownMenuItem>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem onClick={onDelete} className="text-destructive">
              Delete workflow
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="mx-0.5 hidden h-6 w-px bg-border xl:block" />
        <Button
          variant="ghost"
          size="sm"
          onClick={onSave}
          className="h-8 gap-1.5 text-foreground/75 hover:!bg-transparent hover:!text-foreground/75"
        >
          <Save className="size-3.5" /> Save
        </Button>
        <Button
          size="sm"
          onClick={onRun}
          disabled={running}
          className="h-8 gap-1.5 bg-primary text-primary-foreground shadow-none hover:!bg-primary hover:!text-primary-foreground"
        >
          <Play className="size-3.5" /> {running ? "Running…" : "Run"}
        </Button>
        <div className="grid size-8 place-items-center rounded-full border border-border bg-surface-raised mono text-[10px] font-semibold text-foreground">
          AM
        </div>
      </div>
    </header>
  );
}
