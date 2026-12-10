using System;
using ShadowChase.Core;
using ShadowChase.Systems;
using ShadowChase.World;
using UnityEngine;

namespace ShadowChase.Player
{
    public class PlayerController : MonoBehaviour
    {
        [Header("Movement Tuning")]
        public float laneWidth = 2.0f;
        public float jumpVelocity = 13.8f;
        public float gravity = -36.0f;
        public float slideDuration = 0.74f;

        public int CurrentSegmentIndex { get; set; }
        public float SegmentProgress { get; set; }
        public float CurrentSpeed { get; private set; } = 14.5f;
        public float TotalDistance { get; private set; }
        public float GuardianDistance { get; set; } = 9.0f;
        public float AbilityCharge { get; set; }
        public bool IsSliding => _slideTimer > 0f;
        public bool IsGrounded { get; private set; } = true;
        public int JumpsCount { get; private set; }
        public int SlidesCount { get; private set; }
        public float VisualYaw { get; private set; }

        private int _targetLane;
        private float _lanePos;
        private float _verticalY;
        private float _verticalVel;
        private float _slideTimer;
        private float _stumbleTimer;
        private float _invulnTimer;
        private float _phaseTimer;
        private float _abilityActiveTimer;
        private float _coyoteTimer;
        private float _jumpBufferTimer;
        private int _queuedTurn;
        private float _turnGraceTimer;

        private Vector2 _touchStart;
        private bool _touchSwiped;
        private float _lastTapTime;

        private ProceduralHumanoidBuilder _rig;
        private ObstacleSpawner _spawner;
        private PowerUpManager _powerUps;
        private AudioManager _audio;
        private EnvironmentManager _env;

        public event Action<string> OnCrash;
        public event Action OnStumble;
        public event Action OnAbilityActivated;

        public void Initialize(ProceduralHumanoidBuilder rig, ObstacleSpawner spawner, PowerUpManager powerUps, AudioManager audio, EnvironmentManager env)
        {
            _rig = rig;
            _spawner = spawner;
            _powerUps = powerUps;
            _audio = audio;
            _env = env;
        }

        public void ResetRunner(GameMode mode)
        {
            CurrentSegmentIndex = 0;
            SegmentProgress = 3.0f;
            _targetLane = 0;
            _lanePos = 0f;
            _verticalY = 0f;
            _verticalVel = 0f;
            IsGrounded = true;
            CurrentSpeed = mode == GameMode.Survival ? 21.5f : 14.5f;
            TotalDistance = 0f;
            GuardianDistance = 9.0f;
            AbilityCharge = 0f;
            _slideTimer = _stumbleTimer = _invulnTimer = _phaseTimer = _abilityActiveTimer = 0f;
            _queuedTurn = 0;
            JumpsCount = SlidesCount = 0;
            VisualYaw = 0f;
            _rig?.SetAnimState(RigAnimState.Run);
        }

        public void GrantReviveSafety()
        {
            _verticalY = 0.5f;
            _verticalVel = 0f;
            _lanePos = 0f;
            _targetLane = 0;
            _invulnTimer = 2.6f;
            GuardianDistance = 9.0f;
            _stumbleTimer = 0f;
        }

        public void TickPlayer(float dt, GameMode mode)
        {
            HandleInput();

            var seg = _spawner.GetSegment(CurrentSegmentIndex);
            if (seg == null) return;

            var diff = DifficultyManager.Evaluate(TotalDistance, mode);
            float targetSpd = Mathf.Clamp(diff.baseSpeed + (TotalDistance % 400f) * 0.012f, diff.baseSpeed, diff.maxSpeed);
            if (_powerUps.IsActive(PowerUpType.SpeedBoost)) targetSpd = Mathf.Max(targetSpd + 10.5f, 34f);
            if (_stumbleTimer > 0f) targetSpd *= 0.65f;
            CurrentSpeed = Mathf.Lerp(CurrentSpeed, targetSpd, dt * 2.5f);

            _slideTimer = Mathf.Max(0f, _slideTimer - dt);
            _stumbleTimer = Mathf.Max(0f, _stumbleTimer - dt);
            _invulnTimer = Mathf.Max(0f, _invulnTimer - dt);
            _phaseTimer = Mathf.Max(0f, _phaseTimer - dt);
            _abilityActiveTimer = Mathf.Max(0f, _abilityActiveTimer - dt);
            _jumpBufferTimer = Mathf.Max(0f, _jumpBufferTimer - dt);
            if (_turnGraceTimer > 0f) { _turnGraceTimer -= dt; if (_turnGraceTimer <= 0f) _queuedTurn = 0; }

            GuardianDistance = _stumbleTimer > 0f
                ? Mathf.Lerp(GuardianDistance, 2.5f, dt * 4f)
                : Mathf.Lerp(GuardianDistance, 9.5f, dt * 0.45f);

            float deltaS = CurrentSpeed * dt;
            SegmentProgress += deltaS;
            TotalDistance += deltaS;
            AbilityCharge = Mathf.Min(100f, AbilityCharge + deltaS * 0.85f);

            // Handle 90-degree turn intersections seamlessly
            if (seg.kind == SegmentKind.Turn && !seg.turnResolved)
            {
                bool autoProtect = _powerUps.IsActive(PowerUpType.SpeedBoost) || _invulnTimer > 0f || _phaseTimer > 0f;
                if (_queuedTurn == seg.turnDir || autoProtect) _targetLane = 0;
                if (SegmentProgress >= 3.45f && SegmentProgress <= 6.2f && (_queuedTurn == seg.turnDir || autoProtect))
                {
                    seg.turnResolved = true;
                    _queuedTurn = 0;
                    float oldS = SegmentProgress;
                    float oldLane = _lanePos;
                    CurrentSegmentIndex++;
                    SegmentProgress = -3.5f + (oldLane * laneWidth) * seg.turnDir;
                    _lanePos = Mathf.Clamp(-seg.turnDir * ((oldS - 3.5f) / laneWidth), -1f, 1f);
                    _targetLane = 0;
                    _audio.PlayLaneSwitch();
                }
                else if (SegmentProgress > 6.55f)
                {
                    if (_powerUps.ConsumeShield())
                    {
                        _invulnTimer = 1.6f;
                        seg.turnResolved = true;
                        CurrentSegmentIndex++;
                        SegmentProgress = -3.0f;
                        _targetLane = 0;
                        _lanePos = 0f;
                    }
                    else
                    {
                        OnCrash?.Invoke("Missed Intersection Turn");
                        return;
                    }
                }
            }

            while (CurrentSegmentIndex < _spawner.SegmentCount - 1 && SegmentProgress >= _spawner.GetSegment(CurrentSegmentIndex).length)
            {
                SegmentProgress -= _spawner.GetSegment(CurrentSegmentIndex).length;
                CurrentSegmentIndex++;
            }

            seg = _spawner.GetSegment(CurrentSegmentIndex);
            if (seg == null) return;

            if (seg.kind == SegmentKind.Collapsing && SegmentProgress > 1.8f)
            {
                seg.collapseTriggered = true;
                seg.collapseDrop += dt * 3.8f;
            }
            if (seg.kind == SegmentKind.Narrow && SegmentProgress < 2.2f) _targetLane = 0;

            BiomeConfig biome = GameCatalog.GetBiome(seg.biome);
            float laneRate = biome.slipperiness > 0.4f ? 7.5f : 13.5f;
            _lanePos = Mathf.Lerp(_lanePos, _targetLane, dt * laneRate);

            bool overPit = (seg.kind == SegmentKind.Gap && SegmentProgress > seg.gapStart + 0.3f && SegmentProgress < seg.gapEnd - 0.3f)
                || (seg.kind == SegmentKind.Narrow && Mathf.Abs(_lanePos) > 0.72f)
                || (seg.kind == SegmentKind.Collapsing && seg.collapseDrop > 2.2f);
            float groundY = seg.kind == SegmentKind.Collapsing ? -seg.collapseDrop : 0f;

            if (IsGrounded)
            {
                if (overPit) { IsGrounded = false; _coyoteTimer = 0.11f; }
                else { _verticalY = groundY; _verticalVel = 0f; _coyoteTimer = 0.1f; }
            }
            else
            {
                _coyoteTimer = Mathf.Max(0f, _coyoteTimer - dt);
                _verticalVel += gravity * dt;
                _verticalY += _verticalVel * dt;
                if (!overPit && _verticalY <= groundY && _verticalVel <= 0f)
                {
                    _verticalY = groundY;
                    _verticalVel = 0f;
                    IsGrounded = true;
                    TryExecuteJump();
                }
            }

            if (_verticalY < -4.2f)
            {
                if (_powerUps.ConsumeShield())
                {
                    _invulnTimer = 1.6f;
                    _verticalY = 1.2f;
                    _verticalVel = 9f;
                    _targetLane = 0;
                    _lanePos = 0f;
                }
                else
                {
                    OnCrash?.Invoke("Fell into the Chasm");
                    return;
                }
            }

            Vector3 wp = seg.GetWorldPosition(SegmentProgress, _lanePos * laneWidth, _verticalY);
            transform.position = wp;
            VisualYaw = Mathf.LerpAngle(VisualYaw, seg.YawDegrees, dt * 14f);
            transform.rotation = Quaternion.Euler(0f, VisualYaw, (_lanePos - _targetLane) * 16f);

            _env?.TransitionToBiome(seg.biome, dt);

            if (_rig != null)
            {
                RigAnimState anim = _stumbleTimer > 0f ? RigAnimState.Stumble
                    : _slideTimer > 0f ? RigAnimState.Slide
                    : !IsGrounded ? (_verticalVel > -1f ? RigAnimState.Jump : RigAnimState.Fall)
                    : (_powerUps.IsActive(PowerUpType.SpeedBoost) || CurrentSpeed > 24f) ? RigAnimState.Sprint
                    : RigAnimState.Run;
                _rig.SetAnimState(anim);
                _rig.SetShieldVisible(_powerUps.IsActive(PowerUpType.Shield));
                _rig.TickAnimation(dt, CurrentSpeed / 16f);
            }

            CheckObstacleCollisions();
        }

        private void HandleInput()
        {
            // PC Keyboard Controls
            if (Input.GetKeyDown(KeyCode.LeftArrow) || Input.GetKeyDown(KeyCode.A)) TriggerLeft();
            if (Input.GetKeyDown(KeyCode.RightArrow) || Input.GetKeyDown(KeyCode.D)) TriggerRight();
            if (Input.GetKeyDown(KeyCode.UpArrow) || Input.GetKeyDown(KeyCode.W) || Input.GetKeyDown(KeyCode.Space)) TriggerJump();
            if (Input.GetKeyDown(KeyCode.DownArrow) || Input.GetKeyDown(KeyCode.S)) TriggerSlide();
            if (Input.GetKeyDown(KeyCode.LeftShift) || Input.GetKeyDown(KeyCode.RightShift)) ActivateSpecialAbility();

            // Android / Mobile Touch Swipe & Double Tap Controls
            if (Input.touchCount > 0)
            {
                Touch t = Input.GetTouch(0);
                if (t.phase == TouchPhase.Began)
                {
                    _touchStart = t.position;
                    _touchSwiped = false;
                    if (Time.unscaledTime - _lastTapTime < 0.28f) { ActivateSpecialAbility(); _lastTapTime = 0f; }
                    else _lastTapTime = Time.unscaledTime;
                }
                else if (t.phase == TouchPhase.Moved && !_touchSwiped)
                {
                    Vector2 delta = t.position - _touchStart;
                    if (delta.magnitude > 42f)
                    {
                        _touchSwiped = true;
                        if (Mathf.Abs(delta.x) > Mathf.Abs(delta.y)) { if (delta.x < 0) TriggerLeft(); else TriggerRight(); }
                        else { if (delta.y > 0) TriggerJump(); else TriggerSlide(); }
                    }
                }
            }
        }

        public void TriggerLeft()
        {
            var seg = _spawner.GetSegment(CurrentSegmentIndex);
            var next = _spawner.GetSegment(CurrentSegmentIndex + 1);
            if ((seg != null && seg.kind == SegmentKind.Turn) || (next != null && next.kind == SegmentKind.Turn && seg != null && seg.length - SegmentProgress < 4f))
            {
                _queuedTurn = -1;
                _turnGraceTimer = 0.65f;
            }
            if (_targetLane > -1) { _targetLane--; _audio?.PlayLaneSwitch(); }
        }

        public void TriggerRight()
        {
            var seg = _spawner.GetSegment(CurrentSegmentIndex);
            var next = _spawner.GetSegment(CurrentSegmentIndex + 1);
            if ((seg != null && seg.kind == SegmentKind.Turn) || (next != null && next.kind == SegmentKind.Turn && seg != null && seg.length - SegmentProgress < 4f))
            {
                _queuedTurn = 1;
                _turnGraceTimer = 0.65f;
            }
            if (_targetLane < 1) { _targetLane++; _audio?.PlayLaneSwitch(); }
        }

        public void TriggerJump() { _jumpBufferTimer = 0.16f; TryExecuteJump(); }

        private void TryExecuteJump()
        {
            if (_jumpBufferTimer <= 0f) return;
            if (IsGrounded || _coyoteTimer > 0f)
            {
                _verticalVel = jumpVelocity;
                IsGrounded = false;
                _coyoteTimer = 0f;
                _jumpBufferTimer = 0f;
                _slideTimer = 0f;
                JumpsCount++;
                _audio?.PlayJump();
            }
        }

        public void TriggerSlide()
        {
            if (!IsGrounded) _verticalVel = Mathf.Min(_verticalVel, -22.5f);
            _slideTimer = slideDuration;
            SlidesCount++;
            _audio?.PlaySlide();
        }

        public void ActivateSpecialAbility()
        {
            if (AbilityCharge < 100f) return;
            AbilityCharge = 0f;
            _abilityActiveTimer = 5.5f;
            var charDef = GameCatalog.GetCharacter(SaveSystem.Instance.Data.selectedCharacterId);
            switch (charDef.abilityId)
            {
                case "adrenaline_dash": _powerUps.Activate(PowerUpType.SpeedBoost, 4.5f); _powerUps.Activate(PowerUpType.Magnet, 4.5f); break;
                case "golden_sense": _powerUps.Activate(PowerUpType.DoubleCoins, 6f); _powerUps.Activate(PowerUpType.Magnet, 6f); break;
                case "vine_stride": _powerUps.Activate(PowerUpType.ScoreMultiplier, 6f); break;
                case "iron_stamina": _powerUps.Activate(PowerUpType.Shield, 10f); GuardianDistance = 11f; break;
                case "relic_ward": _powerUps.Activate(PowerUpType.Shield, 12f); _powerUps.Activate(PowerUpType.DoubleCoins, 6f); break;
                case "phantom_phase": _phaseTimer = 4.8f; break;
                case "sunblade_cleave": _invulnTimer = 2.5f; _spawner.ClearObstaclesAhead(transform.position, 35f); break;
                case "hyper_sprint": _powerUps.Activate(PowerUpType.SpeedBoost, 5.2f); _powerUps.Activate(PowerUpType.ScoreMultiplier, 6f); break;
            }
            _audio?.PlayPowerUp();
            OnAbilityActivated?.Invoke();
        }

        private void CheckObstacleCollisions()
        {
            if (_invulnTimer > 0f || _phaseTimer > 0f) return;
            float pHeight = IsSliding ? 0.85f : 1.72f;
            if (_spawner.TryHitObstacle(transform.position, _verticalY, _verticalY + pHeight, 0.36f, out string reason, out bool isEdgeGraze))
            {
                if (_powerUps.IsActive(PowerUpType.SpeedBoost)) return;
                if (_powerUps.ConsumeShield()) { _invulnTimer = 1.6f; _audio?.PlayStumble(); return; }
                if (isEdgeGraze && GuardianDistance > 5f)
                {
                    _stumbleTimer = 0.85f;
                    _invulnTimer = 0.7f;
                    _audio?.PlayStumble();
                    OnStumble?.Invoke();
                    return;
                }
                OnCrash?.Invoke(reason);
            }
        }
    }
}
