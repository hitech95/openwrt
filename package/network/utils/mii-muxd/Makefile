include $(TOPDIR)/rules.mk

PKG_NAME:=mii-muxd
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only
include $(INCLUDE_DIR)/package.mk

define Package/mii-muxd
  SECTION:=net
  CATEGORY:=Network
  TITLE:=MII mux configuration and health policy service
  PKGARCH:=all
  DEPENDS:=+mii-muxctl +ucode +ucode-mod-fs +ucode-mod-uci +ucode-mod-uloop
endef

define Package/rpcd-mod-mii-mux
  SECTION:=net
  CATEGORY:=Network
  TITLE:=MII mux configuration and status over ubus
  PKGARCH:=all
  DEPENDS:=+mii-muxd +rpcd-mod-ucode
endef

define Build/Compile
endef

define Package/mii-muxd/conffiles
/etc/config/mii_mux
endef

define Package/mii-muxd/install
	$(INSTALL_DIR) $(1)/etc/init.d $(1)/etc/config $(1)/usr/sbin $(1)/usr/share/ucode/mii_mux
	$(INSTALL_CONF) ./files/config $(1)/etc/config/mii_mux
	$(INSTALL_BIN) ./files/init $(1)/etc/init.d/mii-muxd
	$(INSTALL_BIN) ./files/daemon.uc $(1)/usr/sbin/mii-muxd
	$(INSTALL_DATA) ./files/policy.module $(1)/usr/share/ucode/mii_mux/policy.uc
	$(INSTALL_DATA) ./files/control.module $(1)/usr/share/ucode/mii_mux/control.uc
endef

define Package/rpcd-mod-mii-mux/install
	$(INSTALL_DIR) $(1)/usr/share/rpcd/ucode $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./files/rpc.uc $(1)/usr/share/rpcd/ucode/mii-mux
	$(INSTALL_DATA) ./files/acl.json $(1)/usr/share/rpcd/acl.d/mii-mux.json
endef

define Package/rpcd-mod-mii-mux/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || /etc/init.d/rpcd reload
exit 0
endef

define Package/rpcd-mod-mii-mux/postrm
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || /etc/init.d/rpcd reload
exit 0
endef

$(eval $(call BuildPackage,mii-muxd))
$(eval $(call BuildPackage,rpcd-mod-mii-mux))
