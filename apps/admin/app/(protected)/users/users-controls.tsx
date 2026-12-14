import { DirectoryToolbar, FilterMenu } from "@/components/directory-controls";
import { UserStatus } from "@/app/store/user.types";

const statusOptions = [
  { value: UserStatus.ACTIVE, label: "Active" },
  { value: UserStatus.SUSPENDED, label: "Suspended" },
];
const verificationOptions = [
  { value: true, label: "Verified" },
  { value: false, label: "Unverified" },
];

interface UsersToolbarProps {
  search: string;
  statuses: readonly UserStatus[];
  verified: readonly boolean[];
  onSearch: (value: string) => void;
  onToggleStatus: (value: UserStatus) => void;
  onToggleVerified: (value: boolean) => void;
  onClear: () => void;
}

/** Filters the directory by search text, account status, and email verification. */
export function UsersToolbar({
  search,
  statuses,
  verified,
  onSearch,
  onToggleStatus,
  onToggleVerified,
  onClear,
}: UsersToolbarProps) {
  return (
    <DirectoryToolbar
      noun="user"
      search={search}
      onSearch={onSearch}
      onClear={onClear}
      filtered={Boolean(statuses.length || verified.length)}
    >
      <FilterMenu
        label="Status"
        options={statusOptions}
        selected={statuses}
        onToggle={onToggleStatus}
      />
      <FilterMenu
        label="Email verification"
        options={verificationOptions}
        selected={verified}
        onToggle={onToggleVerified}
      />
    </DirectoryToolbar>
  );
}
