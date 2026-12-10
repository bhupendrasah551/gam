Shader "ShadowChase/WaterLavaURP"
{
    Properties
    {
        _WaterColor ("Water / Lava Color", Color) = (0.11, 0.48, 0.53, 0.88)
        _SkyColor ("Sky Reflection Color", Color) = (0.28, 0.52, 0.82, 1.0)
        _IsLava ("Is Lava (0 or 1)", Float) = 0
        _WaveSpeed ("Wave Speed", Float) = 2.6
    }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent" "RenderPipeline"="UniversalPipeline" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off

        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes { float4 positionOS : POSITION; };
            struct Varyings
            {
                float4 positionHCS : SV_POSITION;
                float3 worldPos : TEXCOORD0;
                float fogCoord : TEXCOORD1;
            };

            CBUFFER_START(UnityPerMaterial)
                half4 _WaterColor;
                half4 _SkyColor;
                float _IsLava;
                float _WaveSpeed;
            CBUFFER_END

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                float3 wp = TransformObjectToWorld(IN.positionOS.xyz);
                float t = _Time.y * _WaveSpeed;
                wp.y += sin(wp.x * 1.4 + t) * 0.05 + cos(wp.z * 1.1 - t * 0.85) * 0.05;
                OUT.worldPos = wp;
                OUT.positionHCS = TransformWorldToHClip(wp);
                OUT.fogCoord = ComputeFogFactor(OUT.positionHCS.z);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                float t = _Time.y * _WaveSpeed;
                float w = sin(IN.worldPos.x * 2.1 + t) * cos(IN.worldPos.z * 1.7 - t * 0.9);
                float3 N = normalize(float3(w * 0.25, 1.0, -w * 0.22));
                float3 V = normalize(GetCameraPositionWS() - IN.worldPos);
                float fresnel = pow(1.0 - saturate(dot(N, V)), 3.0);

                half3 col;
                half alpha;
                if (_IsLava > 0.5)
                {
                    float flow = saturate(sin(IN.worldPos.z * 0.7 - t * 0.8 + w * 2.0) * 0.5 + 0.5);
                    col = lerp(half3(0.28, 0.04, 0.01), half3(1.4, 0.45, 0.05), flow * 0.8 + fresnel * 0.2);
                    alpha = 1.0;
                }
                else
                {
                    col = lerp(_WaterColor.rgb, _SkyColor.rgb, fresnel * 0.75);
                    alpha = _WaterColor.a;
                }
                col = MixFog(col, IN.fogCoord);
                return half4(col, alpha);
            }
            ENDHLSL
        }
    }
}
