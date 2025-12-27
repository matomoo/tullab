import { create } from "zustand";
import { devtools } from "zustand/middleware";

interface UpdatedUser {
  id: string;
  name: string;
  email: string;
  full_name: string;
  role: string;
}

interface AuthState {
  currentUpdatedUser: UpdatedUser;
  setUpdatedUser: (user: UpdatedUser) => void;
}

export const useAuthStore = create<AuthState>()(
  devtools(
    (set, get) => ({
      currentUpdatedUser: null,

      setUpdatedUser: (user) => {
        set({ currentUpdatedUser: user });
      },
    }),
    {
      name: "auth-store",
    }
  )
);
