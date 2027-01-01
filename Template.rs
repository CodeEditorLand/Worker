//! # Template: the Element index card for Worker
//!
//! ## Contract
//!
//! - `Emoji: &str`: the emoji this Element's index card leads with (`🍩`).
//! - `Template(<Model>) -> impl View`: renders `<Emoji> [**<Name>**](<URL>)`
//!   with Topcoat's `view!`.
//! - `MUST` take the name and link from `TemplateCore::Model::TemplateCoreModelRow`; `MUST
//!   NOT` hand-type them (mechanism: only `Model.Name` and `Model.URL` are
//!   interpolated).
//!
//! ## Limits
//!
//! - Renders one card only; the index itself and its ordering are owned by
//!   `Maintain Template` through `Grammar::Template!`.
//! - The literal pieces are HTML-inert; interpolated values are escaped by
//!   Topcoat, which is what a name needs.

/// The emoji this Element's index card leads with.
pub const Emoji: &str = "🍩";

/// Render this Element's index card.
pub fn Template(Model: &Model) -> impl View + use<'_> {

	let cx = Cx::new();

	view! {
		(Emoji) " [**" (Model.Name.clone()) "**](" (Model.URL.clone()) ")"
	}
}

use topcoat::{
	context::Cx,
	view::{View, view},
};

use ::TemplateCore::Model::TemplateCoreModelRow as Model;
