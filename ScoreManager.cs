using ShadowChase.Core;
using UnityEngine;

namespace ShadowChase.Systems
{
    public class ScoreManager : MonoBehaviour
    {
        public float RunScore { get; private set; }
        public int RunCoins { get; private set; }
        public int RunDiamonds { get; private set; }
        public int RunArtifacts { get; private set; }

        public void ResetRun()
        {
            RunScore = 0f;
            RunCoins = 0;
            RunDiamonds = 0;
            RunArtifacts = 0;
        }

        public void AddDistanceScore(float deltaMeters, bool multiplierActive, GameMode mode)
        {
            float mult = (multiplierActive ? 2f : 1f) * (mode == GameMode.Survival ? 1.5f : 1f);
            RunScore += deltaMeters * 12f * mult;
        }

        public void RegisterCollectible(CoinTier tier, bool doubleCoins)
        {
            int mult = doubleCoins ? 2 : 1;
            switch (tier)
            {
                case CoinTier.Diamond: RunDiamonds++; RunScore += 150; break;
                case CoinTier.Artifact: RunArtifacts++; RunScore += 500; break;
                case CoinTier.Gold: RunCoins += 5 * mult; RunScore += 50 * mult; break;
                case CoinTier.Silver: RunCoins += 3 * mult; RunScore += 30 * mult; break;
                default: RunCoins += 1 * mult; RunScore += 10 * mult; break;
            }
        }
    }
}
