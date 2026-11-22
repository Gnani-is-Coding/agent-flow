import { Background, ReactFlow, ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Palette from "@/components/canvas/Palette";
import { DragEvent } from "react";
import Canvas from "@/components/canvas";

export default function WorkflowEditor() {
    
    return (
        <div className="flex flex-row">
            <Palette />
            <ReactFlowProvider><Canvas /></ReactFlowProvider>
        </div>
    );
}
