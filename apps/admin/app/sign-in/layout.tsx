const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <main className="h-dvh flex items-center justify-center">
      {children}
    </main>
  );
};

export default AuthLayout;
