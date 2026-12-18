/**
 * Netlify Function: meli-prices.js
 * Consulta la API pública de listing_prices de Mercado Libre Argentina (MLA)
 * Uso: /.netlify/functions/meli-prices?price=25000&listing_type_id=gold_special
 */
export async function handler(event) {
    // Cabeceras CORS para permitir llamadas desde tu PWA
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Content-Type': 'application/json',
    };

    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers, body: '' };
    }

    try {
        const params = event.queryStringParameters || {};
        const price = Number(params.price) || 10000;
        // gold_special = Clásica | gold_pro = Premium
        const listingType = params.listing_type_id || 'gold_special';
        const categoryId = params.category_id || '';

        let url = `https://api.mercadolibre.com/sites/MLA/listing_prices?price=${encodeURIComponent(price)}&listing_type_id=${encodeURIComponent(listingType)}`;
        if (categoryId) {
            url += `&category_id=${encodeURIComponent(categoryId)}`;
        }

        // Si configuraste MELI_ACCESS_TOKEN en Netlify (Environment variables), lo enviamos
        const fetchHeaders = { 'Accept': 'application/json' };
        const token = process.env.MELI_ACCESS_TOKEN;
        if (token) {
            fetchHeaders['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(url, { headers: fetchHeaders });
        if (!response.ok) {
            const errorText = await response.text();
            // Fallback estimado si MeLi exige autenticación (401/403) o bloquea la IP
            const isClassic = listingType !== 'gold_pro';
            const fallbackPct = isClassic ? 14.5 : 28.0;
            let fallbackFixed = 0;
            if (price < 15000) fallbackFixed = 1330;
            else if (price < 24000) fallbackFixed = 2740;
            else if (price < 33000) fallbackFixed = 3320;
            else fallbackFixed = 0; // Desde $33.000 no aplica costo fijo por unidad

            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({
                    listing_type_id: listingType,
                    percentage_fee: fallbackPct,
                    fixed_fee: fallbackFixed,
                    sale_fee_amount: Number(((price * (fallbackPct / 100)) + fallbackFixed).toFixed(2)),
                    fallback: true,
                    upstream_status: response.status,
                    reference_url: 'https://www.mercadolibre.com.ar/ayuda/Cargos-por-vender-productos_870',
                    details: errorText.slice(0, 300),
                }),
            };
        }

        const data = await response.json();
        // Extraemos el porcentaje de comisión y el costo fijo si existe
        const item = Array.isArray(data) ? data[0] : data;
        const saleFeeDetails = item?.sale_fee_details || {};

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                listing_type_id: item?.listing_type_id,
                percentage_fee: saleFeeDetails.percentage_fee ?? 0,
                fixed_fee: saleFeeDetails.fixed_fee ?? 0,
                sale_fee_amount: item?.sale_fee_amount ?? 0,
                raw: item,
            }),
        };
    } catch (error) {
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ error: 'Error interno en la función', message: error.message }),
        };
    }
}
