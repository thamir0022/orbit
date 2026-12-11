import { toApiError } from "@orbit/http-client";
import { useErrorDialogStore } from "@/app/store/error-dialog.store";

/** Shows the final request failure after React Query finishes retrying. */
export function showRequestError(cause: unknown) {
  const error = toApiError(cause);
  if (error.type !== "CANCELED") {
    useErrorDialogStore
      .getState()
      .actions.showErrorDialog("Request failed", error.message);
  }
}
