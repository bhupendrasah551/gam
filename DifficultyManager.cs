using ShadowChase.Core;

namespace ShadowChase.Systems
{
    public static class DifficultyManager
    {
        public static DifficultyProfile Evaluate(float distance, GameMode mode)
        {
            float effectiveDist = mode == GameMode.Survival ? distance + 1200f : distance;
            DifficultyProfile current = GameCatalog.DifficultyProfiles[0];
            foreach (var p in GameCatalog.DifficultyProfiles)
            {
                if (effectiveDist >= p.minDistance) current = p;
            }
            return current;
        }
    }
}
