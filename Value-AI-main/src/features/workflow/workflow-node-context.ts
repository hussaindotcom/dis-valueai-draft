import { createContext } from "react";

export type WorkflowNodeActions = {
  editNode: (nodeId: string) => void;
  addNextNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  togglePin: (nodeId: string) => void;
};

export const WorkflowNodeActionsContext = createContext<WorkflowNodeActions>({
  editNode: () => undefined,
  addNextNode: () => undefined,
  deleteNode: () => undefined,
  togglePin: () => undefined,
});
