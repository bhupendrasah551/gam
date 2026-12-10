using ShadowChase.Player;
using ShadowChase.Systems;
using ShadowChase.UI;
using ShadowChase.World;
using UnityEngine;
using UnityEngine.Rendering;

namespace ShadowChase.Core
{
    public class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }

        public GameState CurrentState { get; private set; } = GameState.MainMenu;
        public GameMode CurrentMode { get; set; } = GameMode.Classic;
        public BiomeId StartBiome { get; set; } = BiomeId.Temple;

        private PlayerController _player;
        private CameraController _camera;
        private ObstacleSpawner _spawner;
        private CoinManager _coins;
        private PowerUpManager _powerUps;
        private ScoreManager _score;
        private EnvironmentManager _env;
        private MissionManager _missions;
        private AudioManager _audio;
        private CharacterSelectionManager _charSel;
        private UIManager _ui;
        private ProceduralHumanoidBuilder _playerRig;

        private float _timeChallengeLeft = 90f;
        private int _runPowerUpsPicked;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            BootstrapSystems();
            ApplyGraphicsSettings();
        }

        private void BootstrapSystems()
        {
            if (SaveSystem.Instance == null) new GameObject("SaveSystem").AddComponent<SaveSystem>();
            _audio = gameObject.AddComponent<AudioManager>();
            _powerUps = gameObject.AddComponent<PowerUpManager>();
            _score = gameObject.AddComponent<ScoreManager>();
            _missions = gameObject.AddComponent<MissionManager>();
            _coins = gameObject.AddComponent<CoinManager>();
            _spawner = gameObject.AddComponent<ObstacleSpawner>();
            _env = gameObject.AddComponent<EnvironmentManager>();
            _env.directionalSun = FindObjectOfType<Light>();

            var playerObj = new GameObject("PlayerRunner");
            _playerRig = playerObj.AddComponent<ProceduralHumanoidBuilder>();
            _player = playerObj.AddComponent<PlayerController>();

            var cam = Camera.main ?? new GameObject("Main Camera", typeof(Camera)).GetComponent<Camera>();
            _camera = cam.gameObject.GetComponent<CameraController>() ?? cam.gameObject.AddComponent<CameraController>();

            _spawner.Initialize(_coins, _powerUps);
            _player.Initialize(_playerRig, _spawner, _powerUps, _audio, _env);
            _player.OnCrash += HandleCrash;
            _player.OnStumble += () => _camera.AddShake(0.5f);
            _player.OnAbilityActivated += () => _camera.AddShake(0.25f);

            var previewObj = new GameObject("CharacterPreviewRig");
            previewObj.transform.position = new Vector3(0, 0, 2.5f);
            _charSel = gameObject.AddComponent<CharacterSelectionManager>();
            _charSel.previewRig = previewObj.AddComponent<ProceduralHumanoidBuilder>();
            _charSel.RebuildPreview(SaveSystem.Instance.Data.selectedCharacterId);

            _ui = gameObject.AddComponent<UIManager>();
            _ui.Initialize(this, _score, _powerUps, _missions, _audio, _charSel);
            _env.ApplyImmediate(BiomeId.Temple);
        }

        public void ApplyGraphicsSettings()
        {
            var s = SaveSystem.Instance.Data.settings;
            QualitySettings.SetQualityLevel((int)s.quality, true);
            Application.targetFrameRate = s.targetFps;
            QualitySettings.vSyncCount = s.vSync ? 1 : 0;
            Screen.fullScreen = s.fullscreen;
            ScalableBufferManager.ResizeBuffers(s.resolutionScale, s.resolutionScale);
            _audio.ApplyVolumeSettings();
        }

        public void StartRun()
        {
            CurrentState = GameState.Playing;
            _runPowerUpsPicked = 0;
            _timeChallengeLeft = 90f;
            _score.ResetRun();
            _coins.ClearAll();
            _powerUps.ResetActive();

            string charId = SaveSystem.Instance.Data.selectedCharacterId;
            _playerRig.BuildCharacter(GameCatalog.GetCharacter(charId), SaveSystem.Instance.GetCustomization(charId));
            _charSel.previewRig.gameObject.SetActive(false);
            _player.gameObject.SetActive(true);

            _spawner.ResetWorld(StartBiome, CurrentMode);
            _player.ResetRunner(CurrentMode);
            _env.ApplyImmediate(StartBiome);
            _camera.ResetCamera(_player.transform.position, 0f);
            _ui.RefreshState(CurrentState);
        }

        public void PauseGame()
        {
            if (CurrentState != GameState.Playing) return;
            CurrentState = GameState.Paused;
            _ui.RefreshState(CurrentState);
        }

        public void ResumeGame()
        {
            if (CurrentState != GameState.Paused) return;
            CurrentState = GameState.Playing;
            _ui.RefreshState(CurrentState);
        }

        public void ReturnToMainMenu()
        {
            CurrentState = GameState.MainMenu;
            _player.gameObject.SetActive(false);
            _charSel.previewRig.gameObject.SetActive(true);
            _charSel.RebuildPreview(SaveSystem.Instance.Data.selectedCharacterId);
            _ui.RefreshState(CurrentState);
        }

        public bool ReviveRun()
        {
            var d = SaveSystem.Instance.Data;
            if (d.reviveTokens > 0) d.reviveTokens--;
            else if (d.coins >= 300) d.coins -= 300;
            else return false;
            SaveSystem.Instance.Save();

            CurrentState = GameState.Playing;
            _spawner.ClearObstaclesAhead(_player.transform.position, 15f);
            _player.GrantReviveSafety();
            _ui.RefreshState(CurrentState);
            return true;
        }

        private void HandleCrash(string reason)
        {
            CurrentState = GameState.GameOver;
            _audio.PlayStumble();
            _camera.AddShake(0.7f);

            var d = SaveSystem.Instance.Data;
            d.coins += _score.RunCoins;
            d.diamonds += _score.RunDiamonds;
            d.artifacts += _score.RunArtifacts;
            if (_score.RunScore > d.bestScore) d.bestScore = Mathf.RoundToInt(_score.RunScore);
            SaveSystem.Instance.AddXp(Mathf.RoundToInt(_player.TotalDistance * 0.35f + _score.RunCoins * 1.4f));
            _missions.RecordRunProgress(_player.TotalDistance, _score.RunCoins, _player.JumpsCount, _player.SlidesCount, _runPowerUpsPicked);
            _ui.ShowGameOver(reason, _player.TotalDistance);
        }

        private void Update()
        {
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                if (CurrentState == GameState.Playing) PauseGame();
                else if (CurrentState == GameState.Paused) ResumeGame();
            }

            if (CurrentState != GameState.Playing) return;

            float dt = Time.deltaTime;
            if (CurrentMode == GameMode.TimeChallenge)
            {
                _timeChallengeLeft -= dt;
                if (_timeChallengeLeft <= 0f) { HandleCrash("Time Challenge Completed"); return; }
            }

            float prevDist = _player.TotalDistance;
            _player.TickPlayer(dt, CurrentMode);
            _player.CurrentSegmentIndex = _spawner.EnsureSegmentsAhead(_player.CurrentSegmentIndex, _player.CurrentSpeed);
            _score.AddDistanceScore(_player.TotalDistance - prevDist, _powerUps.IsActive(PowerUpType.ScoreMultiplier), CurrentMode);

            _coins.TickCollectibles(dt, _player.transform.position, _powerUps.IsActive(PowerUpType.Magnet), tier =>
            {
                _score.RegisterCollectible(tier, _powerUps.IsActive(PowerUpType.DoubleCoins));
                _player.AbilityCharge = Mathf.Min(100f, _player.AbilityCharge + 2.2f);
                _audio.PlayCoin();
            });

            _powerUps.TickPowerUps(dt, _player.transform.position, _ => { _runPowerUpsPicked++; _audio.PlayPowerUp(); });
            _camera.UpdateFollow(dt, _player);
            _ui.UpdateHud(_player, _timeChallengeLeft, CurrentMode == GameMode.TimeChallenge);
        }
    }
}
