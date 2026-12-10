# Shadow Chase: The Lost Kingdom (Unity 3D Cross-Platform Project)

A modular cross-platform **Unity 3D (URP)** endless runner targeting **Windows PC (`.exe`)** and **Android (`.apk` / `.aab`)** from a single shared C# codebase.

## Architecture Overview

- `Assets/Scripts/Core/`
  - `GameDataModels.cs`: Serializable profiles for 8 characters, customization items, 6 biomes, 6 difficulty stages, power-ups, missions, achievements, and save schema.
  - `GameCatalog.cs`: Central configuration for Alex Morgan, Ethan Carter, Sophia Williams, Daniel Brooks, Isabella Rose, Noah Blake, Olivia James, and Ryan Cooper, plus all 6 environments.
  - `GameManager.cs`: Master game loop, state machine, revive flow, mode timer, and system bootstrapping.
  - `SaveSystem.cs`: Atomic local persistent JSON storage (`Application.persistentDataPath`) with `ICloudSaveProvider` hook for future cloud sync.
- `Assets/Scripts/Player/`
  - `PlayerController.cs`: 3-lane switching, 90° intersection turning, jump/coyote/fast-fall slide physics, ice/mud handling, special abilities, keyboard + touch swipe controls.
  - `CameraController.cs`: Smooth third-person follow, dynamic FOV, 90° corner yaw tracking, trauma shake, and opening relic pan.
  - `ProceduralHumanoidBuilder.cs`: Articulated humanoid skeletal builder, facial details, outfits/hair/accessories, procedural PBR textures, and smooth state-blended animation.
- `Assets/Scripts/World/`
  - `EnvironmentManager.cs`: Dynamic biome lighting, fog, sun color, and water/lava shader parameter transitions.
  - `ObstacleSpawner.cs`: Procedural segment & fair obstacle generator (gaps, collapsing platforms, narrow bridges, 90° turns, jump/slide/lane hazards).
  - `CoinManager.cs`: Object-pooled coins, diamonds, and magnet pull physics.
- `Assets/Scripts/Systems/`
  - `PowerUpManager.cs`, `ScoreManager.cs`, `DifficultyManager.cs`, `MissionManager.cs`, `AudioManager.cs`, `CharacterSelectionManager.cs`
- `Assets/Scripts/UI/`
  - `UIManager.cs`: Adaptive safe-area mobile & desktop UI hierarchy.
- `Assets/Shaders/`
  - `ShadowChaseWaterLava.shader`: URP animated water & lava shader with Fresnel reflections.
  - `ShadowChaseMotionBlur.shader`: URP radial speed motion blur post-process shader.
- `Assets/Editor/`
  - `ShadowChaseSceneBuilder.cs`: One-click scene & lighting initializer.
  - `BuildPipelineTool.cs`: Automated Windows `.exe`, Android `.apk`, and Android `.aab` exporter.
