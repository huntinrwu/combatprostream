"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { goLive, type ControlResult } from "./actions";

const initial: ControlResult = { error: null };

export function GoLiveForm({ replacing }: { replacing: boolean }) {
  const [state, action, pending] = useActionState(goLive, initial);

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="youtube_url">YouTube live link</Label>
        <Input
          id="youtube_url"
          name="youtube_url"
          placeholder="https://www.youtube.com/watch?v=…"
          autoComplete="off"
          required
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="title">Title shown under the video (optional)</Label>
        <Input id="title" name="title" placeholder="Fight Night — Main Card" maxLength={200} />
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start px-5">
        {pending ? "Going live…" : replacing ? "Switch to this video" : "Go live"}
      </Button>
    </form>
  );
}
