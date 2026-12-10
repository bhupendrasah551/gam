using System;
using ShadowChase.Core;
using ShadowChase.Player;
using ShadowChase.Systems;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ShadowChase.UI
{
    public class UIManager : MonoBehaviour
    {
        private GameManager _gm;
        private ScoreManager _score;
        private PowerUpManager _powerUps;
        private MissionManager _missions;
        private AudioManager _audio;
        private CharacterSelectionManager _charSel;

        private Canvas _canvas;
        private RectTransform _safeRoot;
        private GameObject _menuPanel, _hudPanel, _pausePanel, _gameOverPanel, _charPanel, _settingsPanel, _storePanel;
        private Text _hudScoreText, _hudDistText, _hudCoinText, _hudSpeedText, _hudTimerText;
        private Text _menuCurrencyText, _goSummaryText, _charDetailText;
        private int _previewIdx;

        public void Initialize(GameManager gm, ScoreManager score, PowerUpManager powerUps, MissionManager missions, AudioManager audio, CharacterSelectionManager charSel)
        {
            _gm = gm;
            _score = score;
            _powerUps = powerUps;
            _missions = missions;
            _audio = audio;
            _charSel = charSel;

            BuildCanvasHierarchy();
            RefreshState(GameState.MainMenu);
        }

        private void BuildCanvasHierarchy()
        {
            if (FindObjectOfType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem", typeof(EventSystem), typeof(StandaloneInputModule));
                DontDestroyOnLoad(es);
            }

            var cObj = new GameObject("ShadowChaseCanvas");
            _canvas = cObj.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = cObj.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080, 1920);
            scaler.matchWidthOrHeight = 0.5f;
            cObj.AddComponent<GraphicRaycaster>();

            var safeGo = new GameObject("SafeAreaRoot", typeof(RectTransform));
            safeGo.transform.SetParent(cObj.transform, false);
            _safeRoot = safeGo.GetComponent<RectTransform>();
            ApplySafeArea();

            _menuPanel = CreatePanel("MainMenuPanel", new Color(0.04f, 0.06f, 0.11f, 0.45f));
            BuildMainMenu();

            _hudPanel = CreatePanel("HudPanel", Color.clear);
            BuildHud();

            _pausePanel = CreatePanel("PausePanel", new Color(0.03f, 0.05f, 0.09f, 0.85f));
            BuildPauseMenu();

            _gameOverPanel = CreatePanel("GameOverPanel", new Color(0.03f, 0.05f, 0.09f, 0.88f));
            BuildGameOverMenu();

            _charPanel = CreatePanel("CharacterPanel", new Color(0.03f, 0.05f, 0.09f, 0.72f));
            BuildCharacterScreen();

            _storePanel = CreatePanel("StorePanel", new Color(0.03f, 0.05f, 0.09f, 0.92f));
            BuildStoreScreen();

            _settingsPanel = CreatePanel("SettingsPanel", new Color(0.03f, 0.05f, 0.09f, 0.92f));
            BuildSettingsScreen();
        }

        private void ApplySafeArea()
        {
            Rect safe = Screen.safeArea;
            Vector2 min = safe.position;
            Vector2 max = safe.position + safe.size;
            min.x /= Mathf.Max(1, Screen.width);
            min.y /= Mathf.Max(1, Screen.height);
            max.x /= Mathf.Max(1, Screen.width);
            max.y /= Mathf.Max(1, Screen.height);
            _safeRoot.anchorMin = min;
            _safeRoot.anchorMax = max;
            _safeRoot.offsetMin = _safeRoot.offsetMax = Vector2.zero;
        }

        private void BuildMainMenu()
        {
            CreateText(_menuPanel.transform, "SHADOW CHASE\nTHE LOST KINGDOM", 44, new Vector2(0.5f, 0.84f), new Vector2(800, 140), Color.white, TextAnchor.MiddleCenter);
            _menuCurrencyText = CreateText(_menuPanel.transform, "", 24, new Vector2(0.5f, 0.74f), new Vector2(760, 50), new Color(1f, 0.84f, 0.35f), TextAnchor.MiddleCenter);

            CreateButton(_menuPanel.transform, "RUN NOW", new Vector2(0.5f, 0.3f), new Vector2(360, 84), new Color(0.95f, 0.65f, 0.16f), () => _gm.StartRun());
            CreateButton(_menuPanel.transform, "CHARACTERS", new Vector2(0.28f, 0.16f), new Vector2(240, 66), new Color(0.16f, 0.22f, 0.35f), () => { _charPanel.SetActive(true); _menuPanel.SetActive(false); RefreshCharacterDetail(); });
            CreateButton(_menuPanel.transform, "STORE", new Vector2(0.5f, 0.16f), new Vector2(210, 66), new Color(0.16f, 0.22f, 0.35f), () => { _storePanel.SetActive(true); _menuPanel.SetActive(false); });
            CreateButton(_menuPanel.transform, "SETTINGS", new Vector2(0.72f, 0.16f), new Vector2(240, 66), new Color(0.16f, 0.22f, 0.35f), () => { _settingsPanel.SetActive(true); _menuPanel.SetActive(false); });
            CreateButton(_menuPanel.transform, "DAILY REWARD", new Vector2(0.5f, 0.06f), new Vector2(260, 56), new Color(0.15f, 0.45f, 0.36f), () => { _missions.ClaimDailyReward(); RefreshCurrencyLabels(); });
        }

        private void BuildHud()
        {
            _hudScoreText = CreateText(_hudPanel.transform, "SCORE: 0", 28, new Vector2(0.2f, 0.94f), new Vector2(340, 50), Color.white, TextAnchor.MiddleLeft);
            _hudDistText = CreateText(_hudPanel.transform, "0 m", 28, new Vector2(0.2f, 0.89f), new Vector2(280, 44), new Color(1f, 0.84f, 0.35f), TextAnchor.MiddleLeft);
            _hudCoinText = CreateText(_hudPanel.transform, "COINS: 0", 26, new Vector2(0.78f, 0.94f), new Vector2(300, 50), new Color(1f, 0.84f, 0.35f), TextAnchor.MiddleRight);
            _hudSpeedText = CreateText(_hudPanel.transform, "14.5 m/s", 22, new Vector2(0.78f, 0.89f), new Vector2(260, 40), Color.cyan, TextAnchor.MiddleRight);
            _hudTimerText = CreateText(_hudPanel.transform, "", 28, new Vector2(0.5f, 0.92f), new Vector2(240, 48), Color.cyan, TextAnchor.MiddleCenter);
            CreateButton(_hudPanel.transform, "PAUSE", new Vector2(0.9f, 0.82f), new Vector2(140, 54), new Color(0.15f, 0.2f, 0.3f), () => _gm.PauseGame());
        }

        private void BuildPauseMenu()
        {
            CreateText(_pausePanel.transform, "GAME PAUSED", 40, new Vector2(0.5f, 0.72f), new Vector2(500, 70), Color.white, TextAnchor.MiddleCenter);
            CreateButton(_pausePanel.transform, "RESUME", new Vector2(0.5f, 0.56f), new Vector2(300, 70), new Color(0.95f, 0.65f, 0.16f), () => _gm.ResumeGame());
            CreateButton(_pausePanel.transform, "RESTART", new Vector2(0.5f, 0.44f), new Vector2(300, 64), new Color(0.2f, 0.28f, 0.4f), () => _gm.StartRun());
            CreateButton(_pausePanel.transform, "MAIN MENU", new Vector2(0.5f, 0.32f), new Vector2(300, 64), new Color(0.65f, 0.18f, 0.24f), () => _gm.ReturnToMainMenu());
        }

        private void BuildGameOverMenu()
        {
            CreateText(_gameOverPanel.transform, "RUN ENDED", 42, new Vector2(0.5f, 0.78f), new Vector2(520, 70), new Color(1f, 0.45f, 0.5f), TextAnchor.MiddleCenter);
            _goSummaryText = CreateText(_gameOverPanel.transform, "", 26, new Vector2(0.5f, 0.6f), new Vector2(680, 180), Color.white, TextAnchor.MiddleCenter);
            CreateButton(_gameOverPanel.transform, "REVIVE", new Vector2(0.5f, 0.42f), new Vector2(320, 68), new Color(0.2f, 0.65f, 0.9f), () => _gm.ReviveRun());
            CreateButton(_gameOverPanel.transform, "PLAY AGAIN", new Vector2(0.5f, 0.3f), new Vector2(320, 72), new Color(0.95f, 0.65f, 0.16f), () => _gm.StartRun());
            CreateButton(_gameOverPanel.transform, "MAIN MENU", new Vector2(0.5f, 0.18f), new Vector2(320, 64), new Color(0.2f, 0.28f, 0.4f), () => _gm.ReturnToMainMenu());
        }

        private void BuildCharacterScreen()
        {
            _charDetailText = CreateText(_charPanel.transform, "", 24, new Vector2(0.5f, 0.34f), new Vector2(780, 200), Color.white, TextAnchor.MiddleCenter);
            CreateButton(_charPanel.transform, "< PREV", new Vector2(0.24f, 0.52f), new Vector2(180, 60), new Color(0.18f, 0.24f, 0.36f), () =>
            {
                _previewIdx = (_previewIdx - 1 + GameCatalog.Characters.Count) % GameCatalog.Characters.Count;
                RefreshCharacterDetail();
            });
            CreateButton(_charPanel.transform, "NEXT >", new Vector2(0.76f, 0.52f), new Vector2(180, 60), new Color(0.18f, 0.24f, 0.36f), () =>
            {
                _previewIdx = (_previewIdx + 1) % GameCatalog.Characters.Count;
                RefreshCharacterDetail();
            });
            CreateButton(_charPanel.transform, "SELECT / UNLOCK", new Vector2(0.5f, 0.18f), new Vector2(320, 70), new Color(0.95f, 0.65f, 0.16f), () =>
            {
                _charSel.SelectOrUnlock(GameCatalog.Characters[_previewIdx].id);
                RefreshCharacterDetail();
            });
            CreateButton(_charPanel.transform, "BACK", new Vector2(0.16f, 0.92f), new Vector2(150, 56), new Color(0.2f, 0.26f, 0.38f), () =>
            {
                _charPanel.SetActive(false);
                _menuPanel.SetActive(true);
                RefreshCurrencyLabels();
            });
        }

        private void BuildStoreScreen()
        {
            CreateText(_storePanel.transform, "ROYAL ARMORY & UPGRADES", 34, new Vector2(0.5f, 0.86f), new Vector2(720, 64), new Color(1f, 0.84f, 0.35f), TextAnchor.MiddleCenter);
            PowerUpType[] types = { PowerUpType.Magnet, PowerUpType.Shield, PowerUpType.SpeedBoost, PowerUpType.ScoreMultiplier, PowerUpType.DoubleCoins };
            for (int i = 0; i < types.Length; i++)
            {
                PowerUpType t = types[i];
                CreateButton(_storePanel.transform, $"Upgrade {t} (450c)", new Vector2(0.5f, 0.72f - i * 0.11f), new Vector2(440, 64), new Color(0.2f, 0.28f, 0.42f), () =>
                {
                    var d = SaveSystem.Instance.Data;
                    if (d.coins >= 450 && SaveSystem.Instance.GetPowerUpLevel(t) < 5)
                    {
                        d.coins -= 450;
                        SaveSystem.Instance.UpgradePowerUp(t);
                        _audio.PlayPowerUp();
                    }
                });
            }
            CreateButton(_storePanel.transform, "BACK", new Vector2(0.16f, 0.92f), new Vector2(150, 56), new Color(0.2f, 0.26f, 0.38f), () =>
            {
                _storePanel.SetActive(false);
                _menuPanel.SetActive(true);
                RefreshCurrencyLabels();
            });
        }

        private void BuildSettingsScreen()
        {
            CreateText(_settingsPanel.transform, "GRAPHICS & DISPLAY SETTINGS", 34, new Vector2(0.5f, 0.86f), new Vector2(720, 64), Color.white, TextAnchor.MiddleCenter);
            QualityTier[] tiers = { QualityTier.Low, QualityTier.Medium, QualityTier.High, QualityTier.Ultra };
            for (int i = 0; i < tiers.Length; i++)
            {
                QualityTier q = tiers[i];
                CreateButton(_settingsPanel.transform, $"Quality: {q}", new Vector2(0.5f, 0.72f - i * 0.11f), new Vector2(360, 62), new Color(0.2f, 0.28f, 0.42f), () =>
                {
                    SaveSystem.Instance.Data.settings.quality = q;
                    SaveSystem.Instance.Save();
                    _gm.ApplyGraphicsSettings();
                });
            }
            CreateButton(_settingsPanel.transform, "Toggle Fullscreen", new Vector2(0.5f, 0.26f), new Vector2(360, 62), new Color(0.18f, 0.42f, 0.56f), () =>
            {
                var s = SaveSystem.Instance.Data.settings;
                s.fullscreen = !s.fullscreen;
                SaveSystem.Instance.Save();
                _gm.ApplyGraphicsSettings();
            });
            CreateButton(_settingsPanel.transform, "BACK", new Vector2(0.16f, 0.92f), new Vector2(150, 56), new Color(0.2f, 0.26f, 0.38f), () =>
            {
                _settingsPanel.SetActive(false);
                _menuPanel.SetActive(true);
            });
        }

        private void RefreshCharacterDetail()
        {
            var c = GameCatalog.Characters[_previewIdx];
            bool owned = SaveSystem.Instance.Data.unlockedCharacters.Contains(c.id);
            _charSel.RebuildPreview(c.id);
            _charDetailText.text = $"{c.displayName} — {c.roleTitle}\n{c.biography}\nAbility: {c.abilityName}\n{(owned ? "UNLOCKED" : $"Cost: {c.unlockCoinCost} Coins")}";
        }

        private void RefreshCurrencyLabels()
        {
            var d = SaveSystem.Instance.Data;
            _menuCurrencyText.text = $"Level {d.level}   |   Coins: {d.coins}   |   Diamonds: {d.diamonds}   |   Best: {d.bestDistance}m";
        }

        public void RefreshState(GameState state)
        {
            _menuPanel.SetActive(state == GameState.MainMenu);
            _hudPanel.SetActive(state == GameState.Playing);
            _pausePanel.SetActive(state == GameState.Paused);
            _gameOverPanel.SetActive(state == GameState.GameOver);
            _charPanel.SetActive(false);
            _storePanel.SetActive(false);
            _settingsPanel.SetActive(false);
            if (state == GameState.MainMenu) RefreshCurrencyLabels();
        }

        public void ShowGameOver(string reason, float dist)
        {
            RefreshState(GameState.GameOver);
            _goSummaryText.text = $"{reason}\n\nDistance: {Mathf.FloorToInt(dist)} m\nScore: {Mathf.FloorToInt(_score.RunScore)}\nCoins: +{_score.RunCoins}   Diamonds: +{_score.RunDiamonds}\nBest Distance: {SaveSystem.Instance.Data.bestDistance} m";
        }

        public void UpdateHud(PlayerController player, float timeLeft, bool showTimer)
        {
            _hudScoreText.text = $"SCORE: {Mathf.FloorToInt(_score.RunScore)}";
            _hudDistText.text = $"{Mathf.FloorToInt(player.TotalDistance)} m";
            _hudCoinText.text = $"COINS: {_score.RunCoins}";
            _hudSpeedText.text = $"{player.CurrentSpeed:F1} m/s";
            _hudTimerText.text = showTimer ? $"TIME: {Mathf.CeilToInt(timeLeft)}s" : "";
        }

        private GameObject CreatePanel(string name, Color bg)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image));
            go.transform.SetParent(_safeRoot, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = rt.offsetMax = Vector2.zero;
            var img = go.GetComponent<Image>();
            img.color = bg;
            img.raycastTarget = bg.a > 0.05f;
            return go;
        }

        private static Text CreateText(Transform parent, string msg, int fontSize, Vector2 anchor, Vector2 size, Color col, TextAnchor align)
        {
            var go = new GameObject("Txt", typeof(RectTransform), typeof(Text));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = rt.anchorMax = anchor;
            rt.sizeDelta = size;
            var t = go.GetComponent<Text>();
            t.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf") ?? Resources.GetBuiltinResource<Font>("Arial.ttf");
            t.text = msg;
            t.fontSize = fontSize;
            t.color = col;
            t.alignment = align;
            t.fontStyle = FontStyle.Bold;
            return t;
        }

        private static Button CreateButton(Transform parent, string label, Vector2 anchor, Vector2 size, Color bg, Action onClick)
        {
            var go = new GameObject("Btn_" + label, typeof(RectTransform), typeof(Image), typeof(Button));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = rt.anchorMax = anchor;
            rt.sizeDelta = size;
            go.GetComponent<Image>().color = bg;
            var btn = go.GetComponent<Button>();
            btn.onClick.AddListener(() => onClick?.Invoke());
            CreateText(go.transform, label, 22, new Vector2(0.5f, 0.5f), size, Color.white, TextAnchor.MiddleCenter);
            return btn;
        }
    }
}
