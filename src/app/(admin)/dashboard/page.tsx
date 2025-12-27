import UserGreeting from "./user-greeting";

export default async function DashboardPage() {
  return (
    <>
      {/* <div className="flex md:flex-row flex-col gap-4 mb-4 justify-between">
        <UserGreeting />
      </div> */}
      <div className="flex md:flex-row flex-col gap-4 mb-4 h-[100px]">
        <div
          className="
          basis-1/2 p-4 rounded-lg flex items-center justify-center
          diagonal-pattern-02 shadow-sm shadow-cyan-400/50 h-full  text-2xl
          "
        >
          Smart Monitoring For Working Smart
        </div>
      </div>
    </>
  );
}
