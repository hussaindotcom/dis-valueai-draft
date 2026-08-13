import { CheckCircle2, ChevronDown, Ellipsis, Pencil, Play, Save, Sparkles } from "lucide-react";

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
  onValidate,
  onRun,
  onCopilot,
  onPublish,
}: {
  onSave: () => void;
  onValidate: () => void;
  onRun: () => void;
  onCopilot: () => void;
  onPublish: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 flex min-h-[78px] flex-wrap items-center gap-3 border-b border-[#303640] bg-[#171b21] px-4 py-2.5 md:px-5">
      <div className="min-w-[190px] flex-1">
        <div className="flex items-center gap-1.5 text-[10px] text-[#778291]">
          <span>workflows</span>
          <span>&gt;</span>
          <span>canvas</span>
          <span>&gt;</span>
          <span className="text-[#a7b0bc]">My workflow</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <h1 className="truncate text-base font-semibold text-[#f2f4f7]">My workflow</h1>
          <button
            type="button"
            aria-label="Rename workflow"
            className="rounded p-1 text-[#7d8897] hover:bg-[#272d35] hover:text-white"
          >
            <Pencil className="size-3.5" />
          </button>
          <span className="mono rounded-full border border-[#3a424d] bg-[#222831] px-2 py-0.5 text-[9px] text-[#aab3bf]">
            v1.0.0
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 border border-[#343b45] bg-[#20252d] px-3 text-[#dbe1e8] hover:bg-[#2a313b]"
        >
          Editor
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 border border-[#343b45] bg-[#20252d] px-3 text-[#dbe1e8] hover:bg-[#2a313b]"
            >
              Publish <ChevronDown className="size-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="border-[#343b45] bg-[#20252d] text-[#e5e9ee]">
            <DropdownMenuItem onClick={onPublish}>Publish v1.0.0</DropdownMenuItem>
            <DropdownMenuItem>Publish as new version</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="More workflow actions"
              className="size-8 border border-[#343b45] bg-[#20252d] text-[#aab3bf] hover:bg-[#2a313b]"
            >
              <Ellipsis className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="border-[#343b45] bg-[#20252d] text-[#e5e9ee]">
            <DropdownMenuItem>Duplicate workflow</DropdownMenuItem>
            <DropdownMenuItem>Export JSON</DropdownMenuItem>
            <DropdownMenuSeparator className="bg-[#343b45]" />
            <DropdownMenuItem className="text-destructive">Delete workflow</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="mx-0.5 hidden h-6 w-px bg-[#343b45] xl:block" />
        <Button
          variant="ghost"
          size="sm"
          onClick={onSave}
          className="h-8 gap-1.5 text-[#cbd3dc] hover:bg-[#272d35]"
        >
          <Save className="size-3.5" /> Save
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onValidate}
          className="h-8 gap-1.5 border-[#3b4653] bg-transparent text-[#cbd3dc] shadow-none hover:bg-[#272d35]"
        >
          <CheckCircle2 className="size-3.5" /> Validate
        </Button>
        <Button
          size="sm"
          onClick={onRun}
          className="h-8 gap-1.5 bg-[#3978b8] text-white shadow-none hover:bg-[#4385c8]"
        >
          <Play className="size-3.5" /> Run
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onCopilot}
          className="h-8 gap-1.5 text-[#cbd3dc] hover:bg-[#272d35]"
        >
          <Sparkles className="size-3.5 text-[#7eaddd]" /> Copilot
        </Button>
        <div className="grid size-8 place-items-center rounded-full border border-[#3b4653] bg-[#252c35] mono text-[10px] font-semibold text-[#d9e0e7]">
          AM
        </div>
      </div>
    </header>
  );
}
