package br.com.unes.app;

import org.json.JSONObject;

import java.text.NumberFormat;
import java.util.Locale;

/** Formatação no padrão brasileiro. */
public final class Formato {

    private static final Locale BR = new Locale("pt", "BR");

    private Formato() {
    }

    /** Número do JSON com N casas ("8,50"); campo nulo vira "—". */
    public static String num(JSONObject o, String campo, int casas) {
        if (o.isNull(campo)) return "—";
        return num(o.optDouble(campo), casas);
    }

    public static String num(double valor, int casas) {
        NumberFormat f = NumberFormat.getNumberInstance(BR);
        f.setMinimumFractionDigits(casas);
        f.setMaximumFractionDigits(casas);
        return f.format(valor);
    }

    /** "2026-09-24" -> "24/09/2026" */
    public static String data(String iso) {
        if (iso == null || iso.length() < 10 || "null".equals(iso)) return "—";
        return iso.substring(8, 10) + "/" + iso.substring(5, 7) + "/" + iso.substring(0, 4);
    }

    /** "NOTURNO" -> "Noturno" */
    public static String titulo(String s) {
        if (s == null || s.isEmpty()) return "";
        String t = s.toLowerCase(BR).replace('_', ' ');
        return Character.toUpperCase(t.charAt(0)) + t.substring(1);
    }
}
