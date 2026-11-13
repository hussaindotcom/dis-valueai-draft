import {
  Check,
  CheckCircle2,
  Ellipsis,
  FilePlus2,
  Pencil,
  Play,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserProfileMenu } from "@/components/orchestra/UserProfileMenu";
import { hasPermission } from "@/auth/authorization";
import { useAuthenticatedUser } from "@/hooks/use-authenticated-user";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function WorkflowHeader({
  onSave,
  onValidate,
  onRun,
  onPublish,
  onDelete,
  onDuplicate,
  onExport,
  onRename,
  onNew,
  workflowName,
  version,
}: {
  onSave: () => void;
  onValidate: () => void;
  onRun: () => void;
  onPublish: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onRename: (name: string) => void;
  onNew: () => void;
  workflowName: string;
  version: string;
}) {
  const { data: user } = useAuthenticatedUser();
  const canEdit = hasPermission(user, "workflow:edit");
  const canPublish = hasPermission(user, "workflow:publish");
  const canRequestPublish = hasPermission(user, "workflow:publish:request");
  const canRun = hasPermission(user, "workflow:run");
  const canCreate = hasPermission(user, "workflow:create");
  const canDelete = hasPermission(user, "workflow:delete");
  const canDuplicate = hasPermission(user, "workflow:duplicate");
  const canExport = hasPermission(user, "workflow:export");
  const canValidate = hasPermission(user, "workflow:validate");
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(workflowName);

  useEffect(() => {
    if (!editingName) setDraftName(workflowName);
  }, [editingName, workflowName]);

  const cancelRename = () => {
    setDraftName(workflowName);
    setEditingName(false);
  };

  const commitRename = () => {
    const nextName = draftName.trim();
    if (!nextName) {
      cancelRename();
      return;
    }
    onRename(nextName);
    setEditingName(false);
  };

  return (
    <header className="workflow-header-glass sticky top-3 z-20 mx-3 mt-3 flex min-h-[78px] flex-wrap items-center gap-3 rounded-2xl border border-white/55 px-4 py-2.5 md:px-5">
      <div className="min-w-[190px] flex-1">
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span>workflows</span>
          <span>&gt;</span>
          <span>canvas</span>
          <span>&gt;</span>
          <span className="text-foreground/75">{workflowName}</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          {editingName ? (
            <div className="flex min-w-0 items-center gap-1">
              <Input
                autoFocus
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commitRename();
                  if (event.key === "Escape") cancelRename();
                }}
                aria-label="Workflow name"
                className="h-8 w-[min(320px,42vw)] border-primary/35 bg-white/45 text-sm font-semibold"
              />
              <button
                type="button"
                onClick={commitRename}
                aria-label="Save workflow name"
                className="rounded p-1.5 text-success hover:bg-success/10"
              >
                <Check className="size-4" />
              </button>
              <button
                type="button"
                onClick={cancelRename}
                aria-label="Cancel workflow rename"
                className="rounded p-1.5 text-muted-foreground hover:bg-accent"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <>
              <h1 className="truncate text-base font-semibold text-foreground">{workflowName}</h1>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  aria-label="Rename workflow"
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <Pencil className="size-3.5" />
                </button>
              ) : null}
            </>
          )}
          <span className="mono rounded-full border border-border bg-muted px-2 py-0.5 text-[9px] text-muted-foreground">
            v{version}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 border border-white/60 bg-white/25 px-3 text-foreground shadow-none hover:!bg-white/25 hover:!text-foreground"
        >
          Editor
        </Button>
        {canCreate ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onNew}
            className="h-8 gap-1.5 border border-white/60 bg-white/25 px-3 text-foreground shadow-none hover:!bg-white/25 hover:!text-foreground"
          >
            <FilePlus2 className="size-3.5" /> New
          </Button>
        ) : null}
        {canPublish || canRequestPublish ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onPublish}
            className="h-8 gap-1.5 border border-white/60 bg-white/25 px-3 text-foreground shadow-none hover:!bg-white/25 hover:!text-foreground"
          >
            <Send className="size-3.5" />
            {canPublish ? "Publish" : "Request publish approval"}
          </Button>
        ) : null}
        {canDelete ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onDelete}
            className="h-8 gap-1.5 border border-destructive/30 bg-white/25 px-3 text-destructive shadow-none hover:!bg-white/25 hover:!text-destructive"
          >
            <Trash2 className="size-3.5" /> Delete
          </Button>
        ) : null}
        {canDuplicate || canExport ? (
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
              {canDuplicate ? (
                <DropdownMenuItem onClick={onDuplicate}>Duplicate workflow</DropdownMenuItem>
              ) : null}
              {canExport ? (
                <DropdownMenuItem onClick={onExport}>Export JSON</DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        <span className="mx-0.5 hidden h-6 w-px bg-border xl:block" />
        {canEdit ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onSave}
            className="h-8 gap-1.5 text-foreground/75 hover:!bg-transparent hover:!text-foreground/75"
          >
            <Save className="size-3.5" /> Save
          </Button>
        ) : null}
        {canValidate ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onValidate}
            className="h-8 gap-1.5 border-white/60 bg-white/15 text-foreground/75 shadow-none hover:!bg-white/15 hover:!text-foreground/75"
          >
            <CheckCircle2 className="size-3.5" /> Validate
          </Button>
        ) : null}
        {canRun ? (
          <Button
            size="sm"
            onClick={onRun}
            className="h-8 gap-1.5 bg-primary text-primary-foreground shadow-none hover:!bg-primary hover:!text-primary-foreground"
          >
            <Play className="size-3.5" /> Run
          </Button>
        ) : null}
        <UserProfileMenu />
      </div>
    </header>
  );
}
