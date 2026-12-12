package fr.nexaflow.openfamily;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

public class RuntimeConfigTest {

    @Test
    public void acceptsHttpAndHttpsAddresses() {
        assertTrue(RuntimeConfig.isUsableServerUrl("http://192.0.2.10:5000"));
        assertTrue(RuntimeConfig.isUsableServerUrl("https://family.example"));
    }

    @Test
    public void rejectsAddressesThatCannotBeOpened() {
        assertFalse(RuntimeConfig.isUsableServerUrl(null));
        assertFalse(RuntimeConfig.isUsableServerUrl(""));
        assertFalse(RuntimeConfig.isUsableServerUrl("   "));
        assertFalse(RuntimeConfig.isUsableServerUrl("family.example"));
        assertFalse(RuntimeConfig.isUsableServerUrl("ftp://family.example"));
        assertFalse(RuntimeConfig.isUsableServerUrl("http://"));
        assertFalse(RuntimeConfig.isUsableServerUrl("http://fam ily.example"));
    }

    @Test
    public void addsTheServerAndKeepsEverythingElse() throws Exception {
        String asset = "{\"appId\":\"x\",\"server\":{\"androidScheme\":\"http\",\"cleartext\":true},"
            + "\"android\":{\"allowMixedContent\":true}}";
        JSONObject out = new JSONObject(RuntimeConfig.withServer(asset, "http://192.0.2.10:5000/", RuntimeConfig.ERROR_PATH));
        assertEquals("http://192.0.2.10:5000", out.getJSONObject("server").getString("url"));
        assertEquals("server-unreachable.html", out.getJSONObject("server").getString("errorPath"));
        assertEquals("http", out.getJSONObject("server").getString("androidScheme"));
        assertTrue(out.getJSONObject("server").getBoolean("cleartext"));
        assertTrue(out.getJSONObject("android").getBoolean("allowMixedContent"));
        assertEquals("x", out.getString("appId"));
    }

    @Test
    public void createsTheServerSectionWhenMissing() throws Exception {
        JSONObject out = new JSONObject(RuntimeConfig.withServer("{}", "https://family.example", RuntimeConfig.ERROR_PATH));
        assertEquals("https://family.example", out.getJSONObject("server").getString("url"));
    }

    @Test
    public void readsTheSameStoreAsTheWebCode() {
        assertEquals("CapacitorStorage", RuntimeConfig.PREFS_GROUP);
        assertEquals("openfamily.serverUrl", RuntimeConfig.SERVER_KEY);
    }
}
