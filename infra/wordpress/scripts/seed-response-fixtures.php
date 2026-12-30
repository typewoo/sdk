<?php
/**
 * Test data for the live response checks (`pnpm types:sync:responses`): one of
 * everything WooCommerce can send, so every field we declare appears in some
 * response. The sample catalog is too plain for that.
 *
 * Tests find it by SKU (`typewoo-fixture`, `typewoo-fixture-variable`) and must
 * not change it. Guarded by the `store_sdk_response_fixtures` option.
 */

if ( get_option( 'store_sdk_response_fixtures' ) ) {
	echo 'Response fixtures already present.';
	return;
}

require_once ABSPATH . 'wp-admin/includes/image.php';

/** Copies WooCommerce's placeholder into the media library. */
function fixture_image( string $name ): int {
	$source = WC()->plugin_path() . '/assets/images/placeholder.webp';
	if ( ! file_exists( $source ) ) {
		$source = WC()->plugin_path() . '/assets/images/placeholder.png';
	}
	$extension = pathinfo( $source, PATHINFO_EXTENSION );
	$upload    = wp_upload_bits( "$name.$extension", null, file_get_contents( $source ) );
	$id        = wp_insert_attachment(
		array(
			'post_title'     => $name,
			'post_status'    => 'inherit',
			'post_mime_type' => "image/$extension",
		),
		$upload['file']
	);
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
	update_post_meta( $id, '_wp_attachment_image_alt', $name );
	return $id;
}

// --- Taxes ------------------------------------------------------------------
update_option( 'woocommerce_calc_taxes', 'yes' );
$tax_rate_id = WC_Tax::_insert_tax_rate(
	array(
		'tax_rate_country'  => 'GR',
		'tax_rate_state'    => '',
		'tax_rate'          => '24.0000',
		'tax_rate_name'     => 'VAT',
		'tax_rate_priority' => 1,
		'tax_rate_compound' => 0,
		'tax_rate_shipping' => 1,
		'tax_rate_order'    => 1,
		'tax_rate_class'    => '',
	)
);

// --- Terms with images ------------------------------------------------------
$category_id = wp_insert_term( 'Fixture category', 'product_cat', array( 'slug' => 'typewoo-fixture' ) )['term_id'];
$brand_id    = wp_insert_term( 'Fixture brand', 'product_brand', array( 'slug' => 'typewoo-fixture' ) )['term_id'];
$tag_id      = wp_insert_term( 'Fixture tag', 'product_tag', array( 'slug' => 'typewoo-fixture' ) )['term_id'];
update_term_meta( $category_id, 'thumbnail_id', fixture_image( 'fixture-category' ) );
update_term_meta( $brand_id, 'thumbnail_id', fixture_image( 'fixture-brand' ) );

// The sample catalog uses `pa_size` without registering it as an attribute.
$attribute_id = wc_attribute_taxonomy_id_by_name( 'size' );
if ( ! $attribute_id ) {
	$attribute_id = wc_create_attribute( array( 'name' => 'Size', 'slug' => 'size' ) );
	register_taxonomy( 'pa_size', 'product' );
}
$size_ids = array();
foreach ( array( 'small', 'large' ) as $size ) {
	$term       = get_term_by( 'slug', $size, 'pa_size' );
	$size_ids[] = $term ? $term->term_id : wp_insert_term( ucfirst( $size ), 'pa_size', array( 'slug' => $size ) )['term_id'];
}

// An attribute whose terms are colors. WooCommerce offers the type only with
// its feature on, but reads it either way.
$visual_type = static fn( array $types ): array => $types + array( 'wc-visual' => 'Visual' );
add_filter( 'product_attributes_type_selector', $visual_type );
wc_create_attribute( array( 'name' => 'Color', 'slug' => 'typewoo-color', 'type' => 'wc-visual' ) );
remove_filter( 'product_attributes_type_selector', $visual_type );
register_taxonomy( 'pa_typewoo-color', 'product' );
$red_id = wp_insert_term( 'Red', 'pa_typewoo-color' )['term_id'];
update_term_meta( $red_id, 'color', '#ff0000' );

// --- A download -------------------------------------------------------------
$uploads       = wp_upload_dir();
$download_path = '/woocommerce_uploads/typewoo-fixture.txt';
file_put_contents( $uploads['basedir'] . $download_path, 'Typewoo fixture' );
$download = new WC_Product_Download();
$download->set_id( md5( 'typewoo-fixture' ) );
$download->set_name( 'Fixture file' );
$download->set_file( $uploads['baseurl'] . $download_path );

// --- A simple product with every field --------------------------------------
$material = new WC_Product_Attribute();
$material->set_name( 'Material' );
$material->set_options( array( 'Cotton', 'Wool' ) );
$material->set_visible( true );

$simple = new WC_Product_Simple();
$simple->set_name( 'Fixture product' );
$simple->set_sku( 'typewoo-fixture' );
$simple->set_description( 'Has every field.' );
$simple->set_short_description( 'Has every field.' );
$simple->set_regular_price( '50' );
$simple->set_sale_price( '40' );
$simple->set_date_on_sale_from( '2020-01-01' );
$simple->set_date_on_sale_to( '2099-01-01' );
$simple->set_category_ids( array( $category_id ) );
$simple->set_tag_ids( array( $tag_id ) );
$simple->set_image_id( fixture_image( 'fixture-product' ) );
$simple->set_gallery_image_ids( array( fixture_image( 'fixture-gallery' ) ) );
$simple->set_attributes( array( $material ) );
$simple->set_manage_stock( true );
$simple->set_stock_quantity( 1000 );
$simple->set_weight( '1' );
$simple->set_length( '10' );
$simple->set_width( '10' );
$simple->set_height( '10' );
$simple->set_downloadable( true );
$simple->set_downloads( array( $download ) );
$simple->update_meta_data( 'typewoo_fixture', 'value' );
$simple->save();
wp_set_object_terms( $simple->get_id(), array( $brand_id ), 'product_brand' );
$review_id = wp_insert_comment(
	array(
		'comment_post_ID'      => $simple->get_id(),
		'comment_author'       => 'Fixture',
		'comment_author_email' => 'fixture@example.com',
		'comment_content'      => 'Fixture review.',
		'comment_type'         => 'review',
		'comment_approved'     => 1,
	)
);
update_comment_meta( $review_id, 'rating', 5 );

// --- A variable product -----------------------------------------------------
$size = new WC_Product_Attribute();
$size->set_id( $attribute_id );
$size->set_name( 'pa_size' );
$size->set_options( $size_ids );
$size->set_visible( true );
$size->set_variation( true );

$variable = new WC_Product_Variable();
$variable->set_name( 'Fixture variable product' );
$variable->set_sku( 'typewoo-fixture-variable' );
$variable->set_category_ids( array( $category_id ) );
$variable->set_tag_ids( array( $tag_id ) );
$variable->set_image_id( fixture_image( 'fixture-variable' ) );
$variable->set_attributes( array( $size ) );
$variable->set_default_attributes( array( 'pa_size' => 'small' ) );
$variable->save();
wp_set_object_terms( $variable->get_id(), array( $brand_id ), 'product_brand' );

$variation_ids = array();
foreach ( array( 'small' => '20', 'large' => '30' ) as $slug => $price ) {
	$variation = new WC_Product_Variation();
	$variation->set_parent_id( $variable->get_id() );
	$variation->set_sku( "typewoo-fixture-$slug" );
	$variation->set_attributes( array( 'pa_size' => $slug ) );
	$variation->set_regular_price( $price );
	$variation->set_image_id( fixture_image( "fixture-$slug" ) );
	$variation->set_downloadable( true );
	$variation->set_downloads( array( $download ) );
	$variation->update_meta_data( 'typewoo_fixture', 'value' );
	$variation->save();
	$variation_ids[] = $variation->get_id();
}
WC_Product_Variable::sync( $variable->get_id() );

$simple->set_cross_sell_ids( array( $variable->get_id() ) );
$simple->set_upsell_ids( array( $variable->get_id() ) );
$simple->save();

// --- A coupon with meta -----------------------------------------------------
$coupon = new WC_Coupon();
$coupon->set_code( 'typewoo-fixture' );
$coupon->set_discount_type( 'percent' );
$coupon->set_amount( 10 );
$coupon->update_meta_data( 'typewoo_fixture', 'value' );
$coupon->save();

// Before 11.1, the sales and top sellers reports only read orders stored as
// posts, and are empty unless new orders are copied there.
if ( version_compare( WC()->version, '11.1.0', '<' ) ) {
	update_option( 'woocommerce_custom_orders_table_data_sync_enabled', 'yes' );
}

// --- A completed order with every kind of line ------------------------------
$customer = get_user_by( 'login', getenv( 'TEST_CUSTOMER_USER' ) ?: 'customer' );
$address  = array(
	'first_name' => 'Fixture',
	'last_name'  => 'Customer',
	'company'    => 'Typewoo',
	'address_1'  => 'Syntagma Square 1',
	'address_2'  => '',
	'city'       => 'Athens',
	'state'      => 'I',
	'postcode'   => '10563',
	'country'    => 'GR',
	'phone'      => '2100000000',
);

$order = wc_create_order( array( 'customer_id' => $customer ? $customer->ID : 0 ) );
$order->set_address( $address + array( 'email' => 'fixture@example.com' ), 'billing' );
$order->set_address( $address, 'shipping' );
$order->add_product( $simple, 2 );
$order->add_product( wc_get_product( $variation_ids[0] ), 1 );
foreach ( $order->get_items() as $item ) {
	$item->add_meta_data( 'Engraving', 'Typewoo' );
	$item->save();
}

$shipping = new WC_Order_Item_Shipping();
$shipping->set_method_title( 'Flat rate' );
$shipping->set_method_id( 'flat_rate' );
$shipping->set_total( '10' );
$order->add_item( $shipping );

$fee = new WC_Order_Item_Fee();
$fee->set_name( 'Gift wrap' );
$fee->set_total( '5' );
$order->add_item( $fee );

$order->set_payment_method( 'cod' );
$order->set_payment_method_title( 'Cash on delivery' );
$order->calculate_totals();
$order->apply_coupon( 'typewoo-fixture' );
foreach ( $order->get_items( array( 'shipping', 'fee', 'tax' ) ) as $item ) {
	$item->add_meta_data( 'typewoo_fixture', 'value' );
	$item->save();
}
$order->update_status( 'completed' );

// Without this, analytics learn about the order only when cron runs.
$sync = array( '\Automattic\WooCommerce\Internal\Admin\Schedulers\OrdersScheduler', 'import' );

foreach ( WC_Data_Store::load( 'customer-download' )->get_downloads( array( 'order_id' => $order->get_id() ) ) as $permission ) {
	$permission->track_download( $order->get_customer_id(), '127.0.0.1' );
}

// --- A partial refund of that order -----------------------------------------
// Not of the first product: refunding it would remove its download log.
$refund_lines = array();
foreach ( $order->get_items( array( 'line_item', 'shipping', 'fee' ) ) as $item_id => $item ) {
	if ( 'line_item' === $item->get_type() && $item->get_product_id() === $simple->get_id() ) {
		continue;
	}
	$refund_lines[ $item_id ] = array(
		'qty'          => 'line_item' === $item->get_type() ? 1 : 0,
		'refund_total' => 1,
		'refund_tax'   => array( $tax_rate_id => 0.24 ),
	);
}
$refund = wc_create_refund(
	array(
		'order_id'   => $order->get_id(),
		'amount'     => count( $refund_lines ) * 1.24,
		'reason'     => 'Fixture refund',
		'line_items' => $refund_lines,
	)
);
if ( is_wp_error( $refund ) ) {
	WP_CLI::error( 'Fixture refund failed: ' . $refund->get_error_message() );
}
foreach ( $refund->get_items( 'tax' ) as $item ) {
	$item->add_meta_data( 'typewoo_fixture', 'value' );
	$item->save();
}

call_user_func( $sync, $order->get_id() );
call_user_func( $sync, $refund->get_id() );

// --- System status ----------------------------------------------------------
// A theme override and a drop-in, both without effect on the REST API.
$theme_templates = get_stylesheet_directory() . '/woocommerce/cart';
wp_mkdir_p( $theme_templates );
copy( WC()->plugin_path() . '/templates/cart/cart-empty.php', "$theme_templates/cart-empty.php" );
file_put_contents( WP_CONTENT_DIR . '/maintenance.php', "<?php\n/* Plugin Name: Typewoo fixture */\n" );
delete_transient( 'wc_system_status_dropins_mu_plugins' );
delete_transient( 'wc_system_status_theme_info' );

update_option( 'store_sdk_response_fixtures', $order->get_id(), true );
echo "Response fixtures created (order {$order->get_id()}).";
