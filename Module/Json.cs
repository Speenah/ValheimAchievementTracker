using System;
using System.Globalization;
using Newtonsoft.Json;
using Newtonsoft.Json.Serialization;

namespace AchievementTracker
{
    // How the JSON models (Catalog.cs, State.cs and the files it references) are written.
    internal static class Json
    {
        private static readonly JsonSerializerSettings Settings = new()
        {
            // Property names in camelCase (CanGet -> "canGet"). Dictionary keys are game tokens and stay as they are.
            ContractResolver = new DefaultContractResolver { NamingStrategy = new CamelCaseNamingStrategy() },
            Converters = { new FloatConverter() }
        };

        public static string Write(object value) => JsonConvert.SerializeObject(value, Settings);

        // Floats with at most 3 decimals ("12", not "12.0"), and NaN or infinity as 0, which plain JSON can't hold.
        private sealed class FloatConverter : JsonConverter<float>
        {
            public override bool CanRead => false;

            public override void WriteJson(JsonWriter writer, float value, JsonSerializer serializer) =>
                writer.WriteRawValue(float.IsNaN(value) || float.IsInfinity(value) ? "0" : value.ToString("0.###", CultureInfo.InvariantCulture));

            public override float ReadJson(JsonReader reader, Type objectType, float existingValue, bool hasExistingValue, JsonSerializer serializer) =>
                throw new NotSupportedException();
        }
    }
}
