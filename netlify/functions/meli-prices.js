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

        const response = await fetch(url);
        if (!response.ok) {
            const errorText = await response.text();
            return {
                statusCode: response.status,
                headers,
                body: JSON.stringify({ error: 'Error consultando Mercado Libre', details: errorText }),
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
