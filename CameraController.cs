using UnityEngine;

namespace ShadowChase.Player
{
    [RequireComponent(typeof(Camera))]
    public class CameraController : MonoBehaviour
    {
        public float followDistance = 6.2f;
        public float followHeight = 3.25f;
        public float lookAheadDistance = 6.5f;

        private Camera _cam;
        private float _yaw;
        private float _shakeTrauma;
        private float _introTimer = 1f;

        private void Awake() => _cam = GetComponent<Camera>();

        public void ResetCamera(Vector3 playerPos, float yawDegrees)
        {
            _yaw = yawDegrees;
            _shakeTrauma = 0f;
            _introTimer = 0f;
            SnapImmediate(playerPos);
        }

        public void AddShake(float trauma) => _shakeTrauma = Mathf.Clamp01(_shakeTrauma + trauma);

        public void UpdateFollow(float dt, PlayerController player)
        {
            if (player == null) return;
            _introTimer = Mathf.Min(1f, _introTimer + dt * 0.65f);
            _yaw = Mathf.LerpAngle(_yaw, player.VisualYaw, dt * 8.5f);

            Quaternion yawRot = Quaternion.Euler(0f, _yaw, 0f);
            Vector3 fwd = yawRot * Vector3.forward;
            Vector3 right = yawRot * Vector3.right;

            float height = player.IsSliding ? 2.55f : (!player.IsGrounded ? 3.65f : followHeight);
            float dist = followDistance;
            float side = 0f;
            if (_introTimer < 1f)
            {
                float k = 1f - _introTimer;
                side = Mathf.Sin(k * Mathf.PI) * 3.2f;
                dist = Mathf.Lerp(followDistance, 4.8f, k);
                height = Mathf.Lerp(height, 2.4f, k);
            }

            Vector3 pPos = player.transform.position;
            Vector3 desiredPos = pPos - fwd * dist + right * side + Vector3.up * height;
            desiredPos.y = Mathf.Max(1.2f, desiredPos.y);
            Vector3 lookTarget = pPos + fwd * lookAheadDistance + Vector3.up * 1.3f;

            transform.position = Vector3.Lerp(transform.position, desiredPos, dt * 12f);

            if (_shakeTrauma > 0f)
            {
                _shakeTrauma = Mathf.Max(0f, _shakeTrauma - dt * 2.8f);
                float amt = _shakeTrauma * _shakeTrauma * 0.35f;
                transform.position += new Vector3(Random.Range(-amt, amt), Random.Range(-amt, amt), 0f);
            }

            transform.LookAt(lookTarget);
            _cam.fieldOfView = Mathf.Lerp(_cam.fieldOfView, Mathf.Clamp(58f + (player.CurrentSpeed - 14f) * 0.75f, 58f, 76f), dt * 4f);
        }

        private void SnapImmediate(Vector3 pPos)
        {
            Quaternion yawRot = Quaternion.Euler(0f, _yaw, 0f);
            Vector3 fwd = yawRot * Vector3.forward;
            transform.position = pPos - fwd * followDistance + Vector3.up * followHeight;
            transform.LookAt(pPos + fwd * lookAheadDistance + Vector3.up * 1.3f);
        }
    }
}
