using System;
using ShadowChase.Core;
using UnityEngine;

namespace ShadowChase.Systems
{
    public class MissionManager : MonoBehaviour
    {
        public void RecordRunProgress(float distance, int coins, int jumps, int slides, int powerUps)
        {
            var data = SaveSystem.Instance.Data;
            data.runsCompleted++;
            data.lifetimeCoins += coins;
            data.cumulativeDistance += Mathf.RoundToInt(distance);
            data.totalJumps += jumps;
            data.totalSlides += slides;
            data.totalPowerUps += powerUps;
            if (distance > data.bestDistance) data.bestDistance = Mathf.RoundToInt(distance);

            foreach (var m in data.missions)
            {
                if (m.claimed) continue;
                switch (m.id)
                {
                    case "m_dist_500": m.progress = Mathf.Max(m.progress, Mathf.RoundToInt(distance)); break;
                    case "m_coins_60": m.progress += coins; break;
                    case "m_jumps_25": m.progress += jumps; break;
                    case "m_slides_20": m.progress += slides; break;
                    case "m_powerups_8": m.progress += powerUps; break;
                    case "m_dist_2000": m.progress = data.cumulativeDistance; break;
                }
            }
            SaveSystem.Instance.Save();
        }

        public bool CanClaimDailyReward()
        {
            return SaveSystem.Instance.Data.lastDailyClaimDate != DateTime.Now.ToString("yyyy-MM-dd");
        }

        public string ClaimDailyReward()
        {
            if (!CanClaimDailyReward()) return null;
            var d = SaveSystem.Instance.Data;
            int day = (d.dailyStreak % 7) + 1;
            string label;
            if (day == 2) { d.diamonds += 5; label = "5 Diamonds"; }
            else if (day == 4) { d.reviveTokens += 1; label = "1 Revive Token"; }
            else if (day == 7) { d.coins += 1000; d.diamonds += 20; label = "Royal Chest"; }
            else { int amt = day * 200; d.coins += amt; label = $"{amt} Coins"; }
            d.dailyStreak++;
            d.lastDailyClaimDate = DateTime.Now.ToString("yyyy-MM-dd");
            SaveSystem.Instance.Save();
            return label;
        }
    }
}
