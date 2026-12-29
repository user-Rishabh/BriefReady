"use client";

import { useCallback, useState } from "react";
import Link from "next/link";

import { useOpenProject } from "@/components/project/project-shell";
import { RequestForm } from "@/components/project/request-form";
import { StageFooter, StagePage } from "@/components/project/stage-layout";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hasProjectEdits, projectTitle, renameProject } from "@/lib/brief";
import { listProjects, updateProject } from "@/lib/project-store";
import { stagePath } from "@/lib/stages";
import { nextVersionName } from "@/lib/versions";

export function RequestStage() {
  const project = useOpenProject();
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const closeForm = useCallback(() => setEditing(false), []);

  return (
    <StagePage
      title="Request"
      description="Your client's original message. It stays exactly as they wrote it, so every point can be checked against it."
    >
      {editing ? (
        <RequestForm project={project} onCancel={closeForm} />
      ) : (
        <>
          <div className="mt-7">
            <Label htmlFor="project-name">Project name</Label>
            <Input
              id="project-name"
              autoComplete="off"
              maxLength={80}
              placeholder={projectTitle(project)}
              value={project.brief?.title ?? project.name}
              onChange={(event) => {
                const name = event.target.value;
                updateProject(project.id, (current) => renameProject(current, name));
              }}
              className="mt-2"
            />
            <p className="mt-2 text-sm text-muted-foreground">
              Saved as you type.{project.brief?.approval && " Renaming the project removes your approval."}
            </p>
          </div>

          <h3 className="mt-7 font-semibold">Client message</h3>
          <blockquote className="mt-2 rounded-lg border bg-card p-5 text-lg leading-relaxed break-words whitespace-pre-line">
            {project.request}
          </blockquote>
          <Button type="button" variant="outline" className="mt-4" onClick={() => setConfirming(true)}>
            Edit or re-analyse
          </Button>

          <StageFooter stage="request" hint="The request has been analysed. Next, check what the AI understood.">
            <Button asChild size="lg">
              <Link href={stagePath(project.id, "analysis")}>Continue to Analysis</Link>
            </Button>
          </StageFooter>
        </>
      )}

      {confirming && (
        <ConfirmDialog
          title="Edit or re-analyse this request?"
          actions={[{ label: "Continue", onSelect: () => setEditing(true) }]}
          onClose={() => setConfirming(false)}
        >
          {hasProjectEdits(project) ? (
            <p>
              Your review and brief belong to this message, so they stay as they are. The new analysis is saved as a
              separate project, “{nextVersionName(project, listProjects())}”.
            </p>
          ) : (
            <p>
              If you change the message, the new analysis is saved as a separate project, “
              {nextVersionName(project, listProjects())}”. If you keep the same message, it replaces the current
              analysis, which you have not edited yet.
            </p>
          )}
        </ConfirmDialog>
      )}
    </StagePage>
  );
}
