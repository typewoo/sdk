<?php
/**
 * Plugin Name: Typewoo test cart extension
 * Description: Test environment only. Registers a Store API update callback, so the integration tests can call POST /wc/store/v1/cart/extensions.
 *
 * Send `{ "namespace": "typewoo-test", "data": { "fee": 5 } }` to add a fee of 5
 * to the cart of the current session.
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
