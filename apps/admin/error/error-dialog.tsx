"use client";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
} from "@orbit/ui/components/alert-dialog";

import {
  useErrorDialog,
  useErrorDialogActions,
} from "@/app/store/error-dialog.store";

export function ErrorDialog() {
  const dialog = useErrorDialog();
  const { closeErrorDialog } = useErrorDialogActions();

  return (
    <AlertDialog
      open={dialog !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeErrorDialog();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{dialog?.title}</AlertDialogTitle>

          <AlertDialogDescription>{dialog?.message}</AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogAction>OK</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
