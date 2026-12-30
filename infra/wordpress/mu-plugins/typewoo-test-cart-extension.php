<?php
/**
 * Plugin Name: Typewoo test cart extension
 * Description: Test environment only. Registers a Store API update callback, so the integration tests can call POST /wc/store/v1/cart/extensions.
 *
 * Send `{ "namespace": "typewoo-test", "data": { "fee": 5 } }` to add a fee of 5
 * to the cart of the current session, or `{ "error": "…" }` to report an error
 * in it. Also gives the `typewoo-fixture` product item data in the cart, the way
 * plugins with product options do.
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'woocommerce_blocks_loaded',
	function () {
		woocommerce_store_api_register_update_callback(
			array(
				'namespace' => 'typewoo-test',
				'callback'  => function ( $data ) {
					WC()->session->set( 'typewoo_test_fee', (float) ( $data['fee'] ?? 0 ) );
					WC()->session->set( 'typewoo_test_error', sanitize_text_field( $data['error'] ?? '' ) );
				},
			)
		);
	}
);

add_action(
	'woocommerce_cart_calculate_fees',
	function ( $cart ) {
		$fee = WC()->session ? (float) WC()->session->get( 'typewoo_test_fee', 0 ) : 0;
		if ( $fee > 0 ) {
			$cart->add_fee( 'Typewoo test fee', $fee );
		}
	}
);

add_action(
	'woocommerce_store_api_cart_errors',
	function ( $errors ) {
		$message = WC()->session ? WC()->session->get( 'typewoo_test_error', '' ) : '';
		if ( $message ) {
			$errors->add( 'typewoo_test', $message );
		}
	}
);

add_filter(
	'woocommerce_get_item_data',
	function ( $item_data, $cart_item ) {
		if ( 'typewoo-fixture' === $cart_item['data']->get_sku() ) {
			$item_data[] = array(
				'key'     => 'Engraving',
				'value'   => 'typewoo',
				'display' => 'Typewoo',
			);
			$item_data[] = array(
				'raw_key' => 'gift',
				'name'    => 'Gift',
				'value'   => 'Yes',
			);
		}
		return $item_data;
	},
	10,
	2
);
