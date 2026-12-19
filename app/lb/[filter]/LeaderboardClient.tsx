"use client";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { fetcher } from "@/public/functions/converters";
import { useState, useEffect } from "react";

import { Switch, Select, SelectItem, Tooltip, Input } from "@heroui/react";

import Leaderboard from "@/components/Leaderboards/Leaderboard";
import Title from "@/components/Title";
import TrophyLeaderboard from "@/components/Leaderboards/TrophyLeaderboard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleInfo, faTrophy, faRankingStar } from "@fortawesome/free-solid-svg-icons";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { createDateFromInput } from "@/public/functions/frontendConverters";

dayjs.extend(utc);
dayjs.extend(timezone);

const filterTypes = new Set(["daily", "weekly", "monthly", "all", "trophy"]);
interface TrophySeasons {
  current: { id: number | null; endsAt: string };
  finalizing: number[];
  published: { id: number; label: string }[];
}

const filters = ["daily", "weekly", "monthly", "all", "trophy"];

const filterToDisplayName = (filter: string) => {
  if (filter === "all" || !filterTypes.has(filter)) return "Lifetime";
  return filter.charAt(0).toUpperCase() + filter.slice(1);
};

export default function LeaderboardClient({ filter }: { filter: string }) {
  const router = useRouter();
  const [showAll, setShowAll] = useState(false);
  const [season, setSeason] = useState("current");
  const [date, setDate] = useState(dayjs().tz("America/Toronto"));

  const isTrophy = filter === "trophy";
  const { data: trophySeasons, error: seasonsError, mutate: retrySeasons } = useSWR<TrophySeasons>(
    isTrophy ? "https://paceman.gg/api/us/trophy/seasons" : null,
    fetcher,
    { refreshInterval: 60_000, keepPreviousData: true }
  );
  const trophyOptions = [
    { key: "current", label: "Current" },
    ...(trophySeasons?.published ?? []).map(({ id, label }) => ({ key: "season " + id, label })),
  ];

  useEffect(() => {
    if (!filterTypes.has(filter)) {
      router.push("/lb/all");
    }
  }, [filter, router]);

  if (!filterTypes.has(filter)) {
    return null;
  }

  const isAll = filter === "all";

  return (
    <div className="flex flex-col h-full fade-in">
      <Title titleOverrite={`PaceMan Leaderboard`} />

      <div className="bg-gray-800/30 backdrop-blur-sm border border-gray-700 rounded-xl shadow-xl overflow-hidden flex-1 max-w-5xl mx-auto w-full">
        <div className="p-3 bg-gray-800/50 border-b border-gray-700">
          <div className="flex items-center mb-3">
            <FontAwesomeIcon
              icon={isTrophy ? faTrophy : faRankingStar}
              className="text-purple-400 mr-2"
            />
            <h2 className="text-xl font-medium">{filterToDisplayName(filter)} Leaderboard</h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Select
              className="w-full sm:w-40"
              variant="bordered"
              size="sm"
              defaultSelectedKeys={[filter]}
              value={filter}
              onChange={(e) =>
                e.target.value !== "" && router.push(`/lb/${e.target.value}`)
              }
              classNames={{
                trigger: "bg-gray-800/30"
              }}
            >
              {filters.map((filter) => (
                <SelectItem key={filter}>
                  {filterToDisplayName(filter)}
                </SelectItem>
              ))}
            </Select>

            {isTrophy ? (
              <Select
                className="w-full sm:w-40"
                variant="bordered"
                size="sm"
                selectedKeys={[season]}
                aria-label="Trophy season"
                onChange={(e) =>
                  e.target.value !== "" && setSeason(e.target.value)
                }
                classNames={{
                  trigger: "bg-gray-800/30"
                }}
              >
                {trophyOptions.map(({ key, label }) => (
                  <SelectItem key={key}>
                    {label}
                  </SelectItem>
                ))}
              </Select>
            ) : !isAll ? (
              <Tooltip
                showArrow
                content={`Localized day start: ${dayjs()
                  .tz("America/Toronto")
                  .startOf("day")
                  .tz(dayjs.tz.guess())
                  .format("HH:mm")}`}
              >
                <div className="w-full sm:w-48 relative shadow-sm">
                  <Input
                    type="date"
                    size="sm"
                    classNames={{
                      inputWrapper: "shadow-sm border-medium border-default-200 data-[hover=true]:border-default-400 rounded-small py-1.5 px-3 bg-gray-800/30",
                      input: "text-small text-foreground-500"
                    }}
                    value={date.tz("America/Toronto").format("YYYY-MM-DD")}
                    onChange={(e) => setDate(dayjs.tz(e.target.value, "America/Toronto"))}
                  />
                </div>
              </Tooltip>
            ) : null}

            {!isTrophy && (
              <div className="flex items-center px-3 py-1.5 rounded-md ml-auto">
                <Switch
                  color="secondary"
                  checked={showAll}
                  onChange={(e) => setShowAll(e.target.checked)}
                >
                  <span>Show All</span>
                </Switch>
              </div>
            )}

            {isTrophy && (
              <Tooltip
                showArrow
                placement="bottom"
                content={
                  <div className="text-left p-2">
                    <p className="font-medium mb-1">Trophy Points:</p>
                    <p>• Daily = 1 point</p>
                    <p>• Weekly = 3 points</p>
                    <p>• Monthly = 5 points</p>
                    <p>• Sub-10 = 1 bonus point</p>
                    <p>• Sub-9 = 2 bonus point</p>
                    <p>• Sub-8 = 3 bonus point</p>
                    <p>• Sub-7 = 4 bonus point</p>
                    <p>• World Record = 5 bonus point</p>
                    <p>• Personal Best is the tie breaker</p>
                  </div>
                }
                className="bg-gray-900"
              >
                <button className="text-gray-300 hover:text-white transition-all p-2 rounded-full hover:bg-gray-700/50 ml-auto hidden md:block">
                  <FontAwesomeIcon icon={faCircleInfo} size="lg" />
                </button>
              </Tooltip>
            )}
          </div>
          {isTrophy && Boolean(trophySeasons?.finalizing.length) && (
            <p role="status" className="mt-2 text-sm text-gray-300">
              {trophySeasons?.finalizing.map((id) => "Season " + id).join(", ")} · Finalizing
            </p>
          )}
          {isTrophy && seasonsError && (
            <p role="status" className="mt-2 text-sm text-gray-300">
              Could not update trophy seasons.{" "}
              <button type="button" className="underline" onClick={() => void retrySeasons()}>Retry</button>
            </p>
          )}
        </div>

        <div className="overflow-auto h-full">
          {isTrophy ? (
            <TrophyLeaderboard season={season} activeSeasonId={trophySeasons?.current.id} endsAt={trophySeasons?.current.endsAt} />
          ) : (
            <Leaderboard
              filter={filter}
              removeDupes={!showAll}
              date={createDateFromInput(date)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
